
-- Update payment rating policy: 0-7 days = 5★, 7-14 days = 4★, >30 days = 3★ + strike
-- (14-30 days remains at 4★ since no explicit tier specified)

-- Update the calculate_payment_rating function
CREATE OR REPLACE FUNCTION public.calculate_payment_rating(days_to_approve integer)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN days_to_approve <= 7 THEN 5
    WHEN days_to_approve <= 30 THEN 4
    ELSE 3
  END;
$function$;

-- Update the get_builder_payment_rating function
CREATE OR REPLACE FUNCTION public.get_builder_payment_rating(p_builder_profile_id uuid)
 RETURNS TABLE(avg_rating numeric, total_payments integer, avg_days_to_pay numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total_days numeric := 0;
  v_count integer := 0;
  rec record;
BEGIN
  -- Get all milestone payment times for this builder's jobs
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(jm.paid_at, jm.approved_at) - jm.requested_at)) / 86400) as days_to_pay
    FROM job_milestones jm
    JOIN jobs j ON j.id = jm.job_id
    WHERE j.builder_id = p_builder_profile_id
      AND jm.status = 'paid'
      AND jm.requested_at IS NOT NULL
      AND (jm.paid_at IS NOT NULL OR jm.approved_at IS NOT NULL)
  LOOP
    v_total_days := v_total_days + rec.days_to_pay;
    v_count := v_count + 1;
  END LOOP;

  -- Get all time log approval times for this builder's jobs
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (tl.approved_at - tl.created_at)) / 86400) as days_to_pay
    FROM time_logs tl
    JOIN jobs j ON j.id = tl.job_id
    WHERE j.builder_id = p_builder_profile_id
      AND tl.status = 'approved'
      AND tl.approved_at IS NOT NULL
  LOOP
    v_total_days := v_total_days + rec.days_to_pay;
    v_count := v_count + 1;
  END LOOP;

  total_payments := v_count;
  
  IF v_count = 0 THEN
    avg_rating := NULL;
    avg_days_to_pay := NULL;
  ELSE
    avg_days_to_pay := ROUND(v_total_days / v_count, 1);
    -- New policy: 0-7 days = 5★, 7-30 days = 4★, >30 days = 3★
    avg_rating := CASE
      WHEN avg_days_to_pay <= 7 THEN 5
      WHEN avg_days_to_pay <= 30 THEN 4
      ELSE 3
    END;
  END IF;

  RETURN NEXT;
END;
$function$;

-- Update late payment strike triggers to use 30-day threshold
-- First drop the existing trigger functions
DROP TRIGGER IF EXISTS record_milestone_late_payment ON job_milestones;
DROP TRIGGER IF EXISTS record_time_log_late_payment ON time_logs;

-- Recreate milestone strike trigger with 30-day threshold
CREATE OR REPLACE FUNCTION record_milestone_late_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_builder_id uuid;
  v_days_diff integer;
BEGIN
  -- Only process when milestone is being marked as paid
  IF NEW.status = 'paid' AND OLD.status != 'paid' AND NEW.requested_at IS NOT NULL THEN
    -- Get the builder ID
    SELECT builder_id INTO v_builder_id FROM jobs WHERE id = NEW.job_id;
    
    -- Calculate days between request and payment
    v_days_diff := EXTRACT(DAY FROM (COALESCE(NEW.paid_at, NOW()) - NEW.requested_at));
    
    -- Record strike if over 30 days (changed from 14)
    IF v_days_diff > 30 THEN
      INSERT INTO late_payment_strikes (
        builder_profile_id,
        job_id,
        milestone_id,
        kind,
        requested_at,
        paid_at,
        days_to_pay
      ) VALUES (
        v_builder_id,
        NEW.job_id,
        NEW.id,
        'milestone',
        NEW.requested_at,
        COALESCE(NEW.paid_at, NOW()),
        v_days_diff
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;

CREATE TRIGGER record_milestone_late_payment
  AFTER UPDATE ON job_milestones
  FOR EACH ROW
  EXECUTE FUNCTION record_milestone_late_payment();

-- Recreate time log strike trigger with 30-day threshold
CREATE OR REPLACE FUNCTION record_time_log_late_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_builder_id uuid;
  v_days_diff integer;
BEGIN
  -- Only process when time log is being approved
  IF NEW.status = 'approved' AND OLD.status != 'approved' THEN
    -- Get the builder ID
    SELECT builder_id INTO v_builder_id FROM jobs WHERE id = NEW.job_id;
    
    -- Calculate days between creation and approval
    v_days_diff := EXTRACT(DAY FROM (COALESCE(NEW.approved_at, NOW()) - NEW.created_at));
    
    -- Record strike if over 30 days (changed from 14)
    IF v_days_diff > 30 THEN
      INSERT INTO late_payment_strikes (
        builder_profile_id,
        job_id,
        time_log_id,
        kind,
        requested_at,
        paid_at,
        days_to_pay
      ) VALUES (
        v_builder_id,
        NEW.job_id,
        NEW.id,
        'time_log',
        NEW.created_at,
        COALESCE(NEW.approved_at, NOW()),
        v_days_diff
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;

CREATE TRIGGER record_time_log_late_payment
  AFTER UPDATE ON time_logs
  FOR EACH ROW
  EXECUTE FUNCTION record_time_log_late_payment();


-- Align payment rating tiers across all functions:
-- ≤7 days = 5★, 8-14 days = 4★, 15-30 days = 3★, 30+ days = 2★
-- Avg 4★+ earns "Pays on Time" badge
-- Strike recorded at 30+ days

-- Update the simple calculate_payment_rating function
CREATE OR REPLACE FUNCTION public.calculate_payment_rating(days_to_approve integer)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN days_to_approve <= 7 THEN 5
    WHEN days_to_approve <= 14 THEN 4
    WHEN days_to_approve <= 30 THEN 3
    ELSE 2
  END;
$function$;

-- Update the get_builder_payment_rating function (overall rating)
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
    avg_rating := CASE
      WHEN avg_days_to_pay <= 7 THEN 5
      WHEN avg_days_to_pay <= 14 THEN 4
      WHEN avg_days_to_pay <= 30 THEN 3
      ELSE 2
    END;
  END IF;

  RETURN NEXT;
END;
$function$;

-- Update the per-job payment rating function
CREATE OR REPLACE FUNCTION public.calculate_builder_payment_rating_for_job(p_job_id uuid, p_builder_profile_id uuid)
RETURNS numeric
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_total_days numeric := 0;
  v_count integer := 0;
  rec record;
  v_avg_days numeric;
BEGIN
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(jm.paid_at, jm.approved_at) - jm.requested_at)) / 86400) as days_to_pay
    FROM job_milestones jm
    WHERE jm.job_id = p_job_id
      AND jm.status = 'paid'
      AND jm.requested_at IS NOT NULL
      AND (jm.paid_at IS NOT NULL OR jm.approved_at IS NOT NULL)
  LOOP
    v_total_days := v_total_days + rec.days_to_pay;
    v_count := v_count + 1;
  END LOOP;

  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (tl.approved_at - tl.created_at)) / 86400) as days_to_pay
    FROM time_logs tl
    JOIN jobs j ON j.id = tl.job_id
    WHERE tl.job_id = p_job_id
      AND j.builder_id = p_builder_profile_id
      AND tl.status = 'approved'
      AND tl.approved_at IS NOT NULL
  LOOP
    v_total_days := v_total_days + rec.days_to_pay;
    v_count := v_count + 1;
  END LOOP;

  IF v_count = 0 THEN
    RETURN NULL;
  END IF;

  v_avg_days := v_total_days / v_count;
  
  RETURN CASE
    WHEN v_avg_days <= 7 THEN 5
    WHEN v_avg_days <= 14 THEN 4
    WHEN v_avg_days <= 30 THEN 3
    ELSE 2
  END;
END;
$function$;

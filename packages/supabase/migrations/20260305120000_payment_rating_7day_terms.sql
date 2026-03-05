-- Paid on time: 7-day default and payment-terms-based star bands
-- Default: COALESCE(payment_terms_days, 7). Bands: 0 overdue = 5★, 1-7 = 4★, 8-14 = 3★, 15+ = 2★

-- Update the per-job payment rating function
CREATE OR REPLACE FUNCTION public.calculate_builder_payment_rating_for_job(p_job_id uuid, p_builder_profile_id uuid)
RETURNS numeric
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_total_days_overdue numeric := 0;
  v_count integer := 0;
  rec record;
  v_avg_days_overdue numeric;
  v_payment_terms integer;
BEGIN
  -- Get the agreed payment terms for this job (default 7 days when null)
  SELECT COALESCE(j.payment_terms_days, 7) INTO v_payment_terms
  FROM jobs j WHERE j.id = p_job_id;

  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(jm.paid_at, jm.approved_at) - jm.requested_at)) / 86400) as days_to_pay
    FROM job_milestones jm
    WHERE jm.job_id = p_job_id
      AND jm.status = 'paid'
      AND jm.requested_at IS NOT NULL
      AND (jm.paid_at IS NOT NULL OR jm.approved_at IS NOT NULL)
  LOOP
    v_total_days_overdue := v_total_days_overdue + GREATEST(0, rec.days_to_pay - v_payment_terms);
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
    v_total_days_overdue := v_total_days_overdue + GREATEST(0, rec.days_to_pay - v_payment_terms);
    v_count := v_count + 1;
  END LOOP;

  IF v_count = 0 THEN
    RETURN NULL;
  END IF;

  v_avg_days_overdue := v_total_days_overdue / v_count;
  
  RETURN CASE
    WHEN v_avg_days_overdue <= 0 THEN 5
    WHEN v_avg_days_overdue <= 7 THEN 4
    WHEN v_avg_days_overdue <= 14 THEN 3
    ELSE 2
  END;
END;
$function$;

-- Update the overall builder payment rating function
CREATE OR REPLACE FUNCTION public.get_builder_payment_rating(p_builder_profile_id uuid)
 RETURNS TABLE(avg_rating numeric, total_payments integer, avg_days_to_pay numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total_days_overdue numeric := 0;
  v_count integer := 0;
  rec record;
BEGIN
  -- Milestones: subtract job's agreed payment terms from actual days (default 7 when null)
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(jm.paid_at, jm.approved_at) - jm.requested_at)) / 86400) as days_to_pay,
      COALESCE(j.payment_terms_days, 7) as payment_terms
    FROM job_milestones jm
    JOIN jobs j ON j.id = jm.job_id
    WHERE j.builder_id = p_builder_profile_id
      AND jm.status = 'paid'
      AND jm.requested_at IS NOT NULL
      AND (jm.paid_at IS NOT NULL OR jm.approved_at IS NOT NULL)
  LOOP
    v_total_days_overdue := v_total_days_overdue + GREATEST(0, rec.days_to_pay - rec.payment_terms);
    v_count := v_count + 1;
  END LOOP;

  -- Time logs: subtract job's agreed payment terms from actual days
  FOR rec IN 
    SELECT 
      GREATEST(0, EXTRACT(EPOCH FROM (tl.approved_at - tl.created_at)) / 86400) as days_to_pay,
      COALESCE(j.payment_terms_days, 7) as payment_terms
    FROM time_logs tl
    JOIN jobs j ON j.id = tl.job_id
    WHERE j.builder_id = p_builder_profile_id
      AND tl.status = 'approved'
      AND tl.approved_at IS NOT NULL
  LOOP
    v_total_days_overdue := v_total_days_overdue + GREATEST(0, rec.days_to_pay - rec.payment_terms);
    v_count := v_count + 1;
  END LOOP;

  total_payments := v_count;
  
  IF v_count = 0 THEN
    avg_rating := NULL;
    avg_days_to_pay := NULL;
  ELSE
    avg_days_to_pay := ROUND(v_total_days_overdue / v_count, 1);
    avg_rating := CASE
      WHEN avg_days_to_pay <= 0 THEN 5
      WHEN avg_days_to_pay <= 7 THEN 4
      WHEN avg_days_to_pay <= 14 THEN 3
      ELSE 2
    END;
  END IF;

  RETURN NEXT;
END;
$function$;

-- Align column comment: null = standard 7 days
COMMENT ON COLUMN public.jobs.payment_terms_days IS 'Agreed payment terms in days (null = standard 7 days)';

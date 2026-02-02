-- 1. Add approved_at to time_logs for tracking when approval happened
ALTER TABLE public.time_logs 
ADD COLUMN approved_at timestamp with time zone;

-- 2. Update existing approved time logs to have approved_at set to updated_at
UPDATE public.time_logs 
SET approved_at = updated_at 
WHERE status = 'approved' AND approved_at IS NULL;

-- 3. Modify late_payment_strikes to support time logs
-- Make milestone_id nullable
ALTER TABLE public.late_payment_strikes 
  ALTER COLUMN milestone_id DROP NOT NULL;

-- Add time_log_id column
ALTER TABLE public.late_payment_strikes 
  ADD COLUMN time_log_id uuid REFERENCES public.time_logs(id);

-- Add constraint ensuring at least one source is set
ALTER TABLE public.late_payment_strikes 
  ADD CONSTRAINT late_payment_strike_source_check CHECK (
    (milestone_id IS NOT NULL) OR (time_log_id IS NOT NULL)
  );

-- Add unique constraint for time logs
CREATE UNIQUE INDEX IF NOT EXISTS late_payment_strikes_time_log_unique 
  ON public.late_payment_strikes(time_log_id) WHERE time_log_id IS NOT NULL;

-- 4. Create function to check for overdue pending time logs (>7 days old)
CREATE OR REPLACE FUNCTION public.builder_has_overdue_time_logs(builder_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.time_logs tl
    JOIN public.jobs j ON tl.job_id = j.id
    WHERE j.builder_id = builder_profile_id
      AND tl.status = 'pending'
      AND tl.created_at < now() - interval '7 days'
  );
$$;

-- 5. Create function to check for overdue pending milestones (>7 days from request)
CREATE OR REPLACE FUNCTION public.builder_has_overdue_milestones(builder_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.job_milestones jm
    JOIN public.jobs j ON jm.job_id = j.id
    WHERE j.builder_id = builder_profile_id
      AND jm.status = 'requested'
      AND jm.requested_at < now() - interval '7 days'
  );
$$;

-- 6. Create combined function to check if builder has any overdue payments
CREATE OR REPLACE FUNCTION public.builder_has_overdue_payments(builder_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.builder_has_overdue_time_logs(builder_profile_id) 
      OR public.builder_has_overdue_milestones(builder_profile_id);
$$;

-- 7. Update builder_can_post_job to check for overdue payments
CREATE OR REPLACE FUNCTION public.builder_can_post_job(builder_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_status json;
BEGIN
  -- Check for overdue payments first (time logs and milestones)
  IF public.builder_has_overdue_payments(builder_profile_id) THEN
    RETURN false;
  END IF;
  
  v_status := public.get_builder_subscription_status(builder_profile_id);
  RETURN (v_status->>'can_post_jobs')::boolean;
END;
$$;

-- 8. Create function to check if builder can approve bids
CREATE OR REPLACE FUNCTION public.builder_can_approve_bids(builder_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT NOT public.builder_has_overdue_payments(builder_profile_id);
$$;

-- 9. Create trigger function to record strikes and set approved_at on time log approval
CREATE OR REPLACE FUNCTION public.handle_time_log_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_job_builder_id uuid;
  v_days integer;
BEGIN
  -- Only process on status change to approved
  IF NOT ((OLD.status IS DISTINCT FROM 'approved') AND NEW.status = 'approved') THEN
    RETURN NEW;
  END IF;

  -- Set approved_at timestamp
  NEW.approved_at := now();
  
  -- Calculate days from submission to approval
  v_days := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NEW.approved_at - NEW.created_at)) / 86400))::int;

  -- Record late payment strike if > 30 days
  IF v_days > 30 THEN
    SELECT j.builder_id INTO v_job_builder_id
    FROM public.jobs j
    WHERE j.id = NEW.job_id;

    IF v_job_builder_id IS NOT NULL THEN
      INSERT INTO public.late_payment_strikes (
        builder_profile_id,
        job_id,
        time_log_id,
        requested_at,
        paid_at,
        days_to_pay,
        kind
      ) VALUES (
        v_job_builder_id,
        NEW.job_id,
        NEW.id,
        NEW.created_at,
        NEW.approved_at,
        v_days,
        'paid_late'
      )
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 10. Create the trigger for time logs
DROP TRIGGER IF EXISTS on_time_log_approval ON public.time_logs;
CREATE TRIGGER on_time_log_approval
  BEFORE UPDATE ON public.time_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_time_log_approval();

-- 11. Function to calculate payment timeliness rating (max stars based on days)
CREATE OR REPLACE FUNCTION public.calculate_payment_rating(days_to_approve integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN days_to_approve <= 7 THEN 5
    WHEN days_to_approve <= 14 THEN 4
    WHEN days_to_approve <= 30 THEN 3
    ELSE 2
  END;
$$;

-- 12. Update get_builder_subscription_status to include overdue payment info
CREATE OR REPLACE FUNCTION public.get_builder_subscription_status(builder_profile_id uuid)
RETURNS json
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_profile RECORD;
  v_subscription RECORD;
  v_job_count integer;
  v_monthly_volume numeric;
  v_trial_days_remaining integer;
  v_current_tier text;
  v_required_tier text;
  v_can_post_jobs boolean;
  v_upgrade_reason text;
  v_has_overdue_payments boolean;
BEGIN
  -- Get profile info
  SELECT * INTO v_profile FROM profiles WHERE id = builder_profile_id AND role = 'builder';
  
  IF v_profile IS NULL THEN
    RETURN json_build_object('error', 'Profile not found or not a builder');
  END IF;
  
  -- Check for overdue payments
  v_has_overdue_payments := public.builder_has_overdue_payments(builder_profile_id);
  
  -- Get active subscription if any
  SELECT * INTO v_subscription 
  FROM subscriptions 
  WHERE profile_id = builder_profile_id 
    AND status = 'active' 
    AND current_period_end > now()
  ORDER BY created_at DESC
  LIMIT 1;
  
  -- Count total jobs posted by this builder
  SELECT COUNT(*) INTO v_job_count FROM jobs WHERE builder_id = builder_profile_id;
  
  -- Calculate monthly job volume
  SELECT COALESCE(SUM(b.amount), 0) INTO v_monthly_volume
  FROM jobs j
  JOIN bids b ON b.job_id = j.id AND b.status = 'accepted'
  WHERE j.builder_id = builder_profile_id
    AND j.status = 'completed'
    AND j.updated_at >= now() - interval '30 days';
  
  -- Calculate trial days remaining
  v_trial_days_remaining := GREATEST(0, 90 - EXTRACT(DAY FROM (now() - v_profile.trial_started_at))::integer);
  
  -- Determine current tier
  IF v_subscription IS NOT NULL THEN
    v_current_tier := v_subscription.plan_type;
  ELSE
    v_current_tier := 'starter';
  END IF;
  
  -- Determine required tier
  IF v_monthly_volume >= 150000 OR v_job_count >= 11 THEN
    v_required_tier := 'premium';
  ELSIF v_monthly_volume >= 50000 OR v_job_count >= 4 THEN
    v_required_tier := 'pro';
  ELSE
    v_required_tier := 'starter';
  END IF;
  
  -- Determine if they can post jobs
  v_can_post_jobs := true;
  v_upgrade_reason := null;
  
  -- Block if overdue payments
  IF v_has_overdue_payments THEN
    v_can_post_jobs := false;
    v_upgrade_reason := 'You have pending payments over 7 days old. Please approve them to continue.';
  ELSIF v_current_tier = 'starter' THEN
    IF v_job_count >= 3 THEN
      v_can_post_jobs := false;
      v_upgrade_reason := 'You have used all 3 free jobs. Upgrade to Pro to continue posting.';
    ELSIF v_trial_days_remaining <= 0 THEN
      v_can_post_jobs := false;
      v_upgrade_reason := 'Your 90-day trial has ended. Upgrade to Pro to continue posting.';
    END IF;
  ELSIF v_current_tier = 'pro' THEN
    IF v_monthly_volume >= 150000 THEN
      v_can_post_jobs := false;
      v_upgrade_reason := 'Your monthly volume exceeds $150k. Upgrade to Premium for unlimited posting.';
    END IF;
  END IF;
  
  RETURN json_build_object(
    'current_tier', v_current_tier,
    'required_tier', v_required_tier,
    'job_count', v_job_count,
    'monthly_volume', v_monthly_volume,
    'trial_days_remaining', v_trial_days_remaining,
    'can_post_jobs', v_can_post_jobs,
    'upgrade_reason', v_upgrade_reason,
    'subscription_active', v_subscription IS NOT NULL,
    'subscription_ends', CASE WHEN v_subscription IS NOT NULL THEN v_subscription.current_period_end ELSE null END,
    'has_overdue_payments', v_has_overdue_payments
  );
END;
$$;

-- 13. Update accept_bid to check for overdue payments
CREATE OR REPLACE FUNCTION public.accept_bid(_bid_id uuid, _job_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _builder_profile_id uuid;
  _job_record RECORD;
  _bid_record RECORD;
  _existing_accepted_bid RECORD;
BEGIN
  -- Input validation
  IF _bid_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Bid ID is required');
  END IF;
  
  IF _job_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Job ID is required');
  END IF;

  -- Get the current user's profile ID (must be builder OR dual access user)
  SELECT id INTO _builder_profile_id
  FROM profiles
  WHERE user_id = auth.uid()
    AND (
      role = 'builder'
      OR id IN (SELECT profile_id FROM dual_access_users)
    );
  
  IF _builder_profile_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'User is not a builder');
  END IF;

  -- Check for overdue payments (time logs and milestones)
  IF public.builder_has_overdue_payments(_builder_profile_id) THEN
    RETURN json_build_object('success', false, 'error', 'You have pending payments over 7 days old. Please approve them before accepting new bids.');
  END IF;

  -- Get the job and verify ownership
  SELECT * INTO _job_record
  FROM jobs
  WHERE id = _job_id AND builder_id = _builder_profile_id
  FOR UPDATE;
  
  IF _job_record IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Job not found or not owned by user');
  END IF;
  
  -- Check job is still open
  IF _job_record.status != 'open' THEN
    RETURN json_build_object('success', false, 'error', 'Job is no longer accepting bids');
  END IF;

  -- Check if there's already an accepted bid for this job
  SELECT * INTO _existing_accepted_bid
  FROM bids
  WHERE job_id = _job_id AND status = 'accepted'
  LIMIT 1;
  
  IF _existing_accepted_bid IS NOT NULL THEN
    RETURN json_build_object('success', false, 'error', 'A bid has already been accepted for this job');
  END IF;

  -- Get the bid and verify it belongs to this job
  SELECT * INTO _bid_record
  FROM bids
  WHERE id = _bid_id AND job_id = _job_id AND status = 'pending'
  FOR UPDATE;
  
  IF _bid_record IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Bid not found or no longer pending');
  END IF;

  -- All checks passed - accept the bid atomically
  UPDATE bids
  SET status = 'accepted', updated_at = now()
  WHERE id = _bid_id;

  UPDATE bids
  SET status = 'rejected', updated_at = now()
  WHERE job_id = _job_id AND id != _bid_id AND status = 'pending';

  UPDATE jobs
  SET status = 'in_progress', updated_at = now()
  WHERE id = _job_id;

  RETURN json_build_object(
    'success', true, 
    'bid_id', _bid_id,
    'job_id', _job_id,
    'amount', _bid_record.amount
  );
END;
$$;
-- Create function to check if builder has pending reviews
CREATE OR REPLACE FUNCTION public.builder_has_pending_reviews(builder_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.jobs j
    JOIN public.bids b ON b.job_id = j.id AND b.status = 'accepted'
    LEFT JOIN public.reviews r ON r.job_id = j.id AND r.reviewer_id = builder_profile_id
    WHERE j.builder_id = builder_profile_id
      AND j.status = 'completed'
      AND r.id IS NULL
  );
$$;

-- Update builder_can_post_job to also check for pending reviews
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
  
  -- Check for pending reviews
  IF public.builder_has_pending_reviews(builder_profile_id) THEN
    RETURN false;
  END IF;
  
  v_status := public.get_builder_subscription_status(builder_profile_id);
  RETURN (v_status->>'can_post_jobs')::boolean;
END;
$$;

-- Update accept_bid to also check for pending reviews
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

  -- Check for pending reviews
  IF public.builder_has_pending_reviews(_builder_profile_id) THEN
    RETURN json_build_object('success', false, 'error', 'You have completed jobs awaiting review. Please leave a review before accepting new bids.');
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

-- Update get_builder_subscription_status to include pending reviews info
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
  v_has_pending_reviews boolean;
BEGIN
  -- Get profile info
  SELECT * INTO v_profile FROM profiles WHERE id = builder_profile_id AND role = 'builder';
  
  IF v_profile IS NULL THEN
    RETURN json_build_object('error', 'Profile not found or not a builder');
  END IF;
  
  -- Check for overdue payments
  v_has_overdue_payments := public.builder_has_overdue_payments(builder_profile_id);
  
  -- Check for pending reviews
  v_has_pending_reviews := public.builder_has_pending_reviews(builder_profile_id);
  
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
  
  -- Block if pending reviews
  IF v_has_pending_reviews THEN
    v_can_post_jobs := false;
    v_upgrade_reason := 'You have completed jobs awaiting review. Please leave a review to continue.';
  -- Block if overdue payments
  ELSIF v_has_overdue_payments THEN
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
    'has_overdue_payments', v_has_overdue_payments,
    'has_pending_reviews', v_has_pending_reviews
  );
END;
$$;
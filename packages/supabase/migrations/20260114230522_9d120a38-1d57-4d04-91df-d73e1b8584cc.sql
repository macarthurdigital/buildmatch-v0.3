-- Add trial_started_at to profiles for tracking 90-day trial
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS trial_started_at timestamp with time zone DEFAULT now();

-- Update existing builder profiles to set trial_started_at to their created_at
UPDATE public.profiles 
SET trial_started_at = created_at 
WHERE role = 'builder' AND trial_started_at IS NULL;

-- Create function to get builder subscription status and usage
CREATE OR REPLACE FUNCTION public.get_builder_subscription_status(builder_profile_id uuid)
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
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
BEGIN
  -- Get profile info
  SELECT * INTO v_profile FROM profiles WHERE id = builder_profile_id AND role = 'builder';
  
  IF v_profile IS NULL THEN
    RETURN json_build_object('error', 'Profile not found or not a builder');
  END IF;
  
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
  
  -- Calculate monthly job volume (sum of accepted bid amounts for jobs completed in last 30 days)
  SELECT COALESCE(SUM(b.amount), 0) INTO v_monthly_volume
  FROM jobs j
  JOIN bids b ON b.job_id = j.id AND b.status = 'accepted'
  WHERE j.builder_id = builder_profile_id
    AND j.status = 'completed'
    AND j.updated_at >= now() - interval '30 days';
  
  -- Calculate trial days remaining
  v_trial_days_remaining := GREATEST(0, 90 - EXTRACT(DAY FROM (now() - v_profile.trial_started_at))::integer);
  
  -- Determine current tier based on subscription
  IF v_subscription IS NOT NULL THEN
    v_current_tier := v_subscription.plan_type;
  ELSE
    v_current_tier := 'starter';
  END IF;
  
  -- Determine required tier based on usage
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
  
  IF v_current_tier = 'starter' THEN
    -- Check starter limits
    IF v_job_count >= 3 THEN
      v_can_post_jobs := false;
      v_upgrade_reason := 'You have used all 3 free jobs. Upgrade to Pro to continue posting.';
    ELSIF v_trial_days_remaining <= 0 THEN
      v_can_post_jobs := false;
      v_upgrade_reason := 'Your 90-day trial has ended. Upgrade to Pro to continue posting.';
    END IF;
  ELSIF v_current_tier = 'pro' THEN
    -- Check pro limits (10 jobs per month, $150k volume)
    IF v_monthly_volume >= 150000 THEN
      v_can_post_jobs := false;
      v_upgrade_reason := 'Your monthly volume exceeds $150k. Upgrade to Premium for unlimited posting.';
    END IF;
  END IF;
  -- Premium has no limits
  
  RETURN json_build_object(
    'current_tier', v_current_tier,
    'required_tier', v_required_tier,
    'job_count', v_job_count,
    'monthly_volume', v_monthly_volume,
    'trial_days_remaining', v_trial_days_remaining,
    'can_post_jobs', v_can_post_jobs,
    'upgrade_reason', v_upgrade_reason,
    'subscription_active', v_subscription IS NOT NULL,
    'subscription_ends', CASE WHEN v_subscription IS NOT NULL THEN v_subscription.current_period_end ELSE null END
  );
END;
$$;

-- Create function to check if builder can post a job (for RLS/validation)
CREATE OR REPLACE FUNCTION public.builder_can_post_job(builder_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status json;
BEGIN
  v_status := public.get_builder_subscription_status(builder_profile_id);
  RETURN (v_status->>'can_post_jobs')::boolean;
END;
$$;
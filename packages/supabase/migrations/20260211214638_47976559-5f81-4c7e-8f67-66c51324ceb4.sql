CREATE OR REPLACE FUNCTION public.get_builder_subscription_status(builder_profile_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
 SET row_security TO 'off'
AS $function$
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
  -- Get profile info (support dual-access users)
  SELECT * INTO v_profile FROM profiles 
  WHERE id = builder_profile_id 
    AND (role = 'builder' OR id IN (SELECT profile_id FROM dual_access_users));
  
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
$function$;
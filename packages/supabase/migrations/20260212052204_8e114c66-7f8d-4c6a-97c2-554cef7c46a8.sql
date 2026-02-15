
-- Update get_builder_subscription_status to:
-- 1. Grant full access (premium tier) during 90-day trial
-- 2. After trial without subscription: read-only archive mode
-- 3. Active jobs can still be completed post-trial
-- 4. Add trial_active, trial_expired flags

CREATE OR REPLACE FUNCTION public.get_builder_subscription_status(builder_profile_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
 SET row_security TO 'off'
AS $function$
DECLARE
  v_profile RECORD;
  v_subscription RECORD;
  v_sub_found boolean := false;
  v_job_count integer;
  v_monthly_volume numeric;
  v_trial_days_remaining integer;
  v_current_tier text;
  v_required_tier text;
  v_can_post_jobs boolean;
  v_upgrade_reason text;
  v_has_overdue_payments boolean;
  v_has_pending_reviews boolean;
  v_trial_active boolean;
  v_trial_expired boolean;
  v_active_job_count integer;
BEGIN
  SELECT * INTO v_profile FROM profiles 
  WHERE id = builder_profile_id 
    AND (role = 'builder' OR id IN (SELECT profile_id FROM dual_access_users));
  
  IF v_profile IS NULL THEN
    RETURN json_build_object('error', 'Profile not found or not a builder');
  END IF;
  
  v_has_overdue_payments := public.builder_has_overdue_payments(builder_profile_id);
  v_has_pending_reviews := public.builder_has_pending_reviews(builder_profile_id);
  
  SELECT * INTO v_subscription 
  FROM public.subscriptions 
  WHERE profile_id = builder_profile_id 
    AND status = 'active' 
    AND current_period_end > now()
  ORDER BY created_at DESC
  LIMIT 1;
  
  v_sub_found := FOUND;
  
  SELECT COUNT(*) INTO v_job_count FROM jobs WHERE builder_id = builder_profile_id;
  
  -- Count active (in_progress) jobs for post-trial completion allowance
  SELECT COUNT(*) INTO v_active_job_count FROM jobs 
  WHERE builder_id = builder_profile_id AND status = 'in_progress';
  
  SELECT COALESCE(SUM(b.amount), 0) INTO v_monthly_volume
  FROM jobs j
  JOIN bids b ON b.job_id = j.id AND b.status = 'accepted'
  WHERE j.builder_id = builder_profile_id
    AND j.status = 'completed'
    AND j.updated_at >= now() - interval '30 days';
  
  v_trial_days_remaining := GREATEST(0, 90 - EXTRACT(DAY FROM (now() - v_profile.trial_started_at))::integer);
  v_trial_active := (v_trial_days_remaining > 0 AND NOT v_sub_found);
  v_trial_expired := (v_trial_days_remaining <= 0 AND NOT v_sub_found);
  
  -- Determine current tier
  IF v_sub_found THEN
    -- Paid subscriber: use their plan tier
    v_current_tier := v_subscription.plan_type;
  ELSIF v_trial_active THEN
    -- During trial: full access (premium equivalent)
    v_current_tier := 'premium';
  ELSE
    -- Trial expired, no subscription: starter (read-only archive mode)
    v_current_tier := 'starter';
  END IF;
  
  -- Required tier based on usage
  IF v_monthly_volume >= 150000 OR v_job_count >= 11 THEN
    v_required_tier := 'premium';
  ELSIF v_monthly_volume >= 50000 OR v_job_count >= 4 THEN
    v_required_tier := 'pro';
  ELSE
    v_required_tier := 'starter';
  END IF;
  
  -- Determine if they can post new jobs
  v_can_post_jobs := true;
  v_upgrade_reason := null;
  
  IF v_has_pending_reviews THEN
    v_can_post_jobs := false;
    v_upgrade_reason := 'You have completed jobs awaiting review. Please leave a review to continue.';
  ELSIF v_has_overdue_payments THEN
    v_can_post_jobs := false;
    v_upgrade_reason := 'You have pending payments over 7 days old. Please approve them to continue.';
  ELSIF v_trial_expired THEN
    -- Trial expired without subscription: block new jobs
    v_can_post_jobs := false;
    v_upgrade_reason := 'Your 90-day trial has ended. Subscribe to a plan to continue posting jobs.';
  ELSIF v_sub_found THEN
    -- Paid subscriber tier limits
    IF v_current_tier = 'pro' AND v_monthly_volume >= 150000 THEN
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
    'trial_active', v_trial_active,
    'trial_expired', v_trial_expired,
    'can_post_jobs', v_can_post_jobs,
    'upgrade_reason', v_upgrade_reason,
    'subscription_active', v_sub_found,
    'subscription_ends', CASE WHEN v_sub_found THEN v_subscription.current_period_end ELSE null END,
    'has_overdue_payments', v_has_overdue_payments,
    'has_pending_reviews', v_has_pending_reviews,
    'active_job_count', v_active_job_count
  );
END;
$function$;

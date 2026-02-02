-- Step 1: Create a secure view for public profile data that hides sensitive fields
-- This view should be used when displaying other users' profiles
CREATE OR REPLACE VIEW public.profiles_public
WITH (security_invoker=on) AS
  SELECT 
    id,
    user_id,
    role,
    full_name,
    company_name,
    created_at,
    updated_at
  FROM public.profiles;
  -- Intentionally excludes: email, phone, abn, referred_by, trial_started_at

-- Step 2: Grant access to the view for authenticated users
GRANT SELECT ON public.profiles_public TO authenticated;
-- Fix referrals RLS policy to use get_my_profile_id() function
-- This avoids RLS recursion issues when querying the profiles table

-- Drop the existing SELECT policy that uses direct profiles query
DROP POLICY IF EXISTS "Users can view own referrals" ON public.referrals;

-- Recreate the SELECT policy using get_my_profile_id() to avoid RLS conflicts
CREATE POLICY "Users can view own referrals"
ON public.referrals
FOR SELECT
USING (referrer_id = public.get_my_profile_id());

-- Also ensure the old INSERT policy is dropped (if it exists) since it was replaced
-- by "Users can create referrals with rate limit" in migration 20260120051055
DROP POLICY IF EXISTS "Users can insert referrals" ON public.referrals;

-- Add comment explaining the fix
COMMENT ON POLICY "Users can view own referrals" ON public.referrals IS 
'Users can view their own referrals. Uses get_my_profile_id() to avoid RLS recursion when checking profiles table.';

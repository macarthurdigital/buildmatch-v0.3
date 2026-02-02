-- Fix profile SELECT RLS permission denied error
-- The issue was that the policy didn't explicitly specify TO authenticated,
-- which could cause timing issues during session initialization

-- Drop the existing restrictive policy
DROP POLICY IF EXISTS "Users can view own profile only" ON public.profiles;

-- Create a policy that allows authenticated users to view their own profile
-- This policy is more explicit and handles the auth session properly
CREATE POLICY "Authenticated users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Add a comment explaining the policy
COMMENT ON POLICY "Authenticated users can view own profile" ON public.profiles IS 
  'Allows authenticated users to view their own profile. The TO authenticated clause ensures the user has a valid session before the policy is evaluated.';

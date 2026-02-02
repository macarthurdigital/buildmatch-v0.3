-- Drop the existing overly permissive SELECT policy
DROP POLICY IF EXISTS "Users can view profiles" ON public.profiles;

-- Create new restrictive policy: users can ONLY see their own full profile
-- Connected users must use get_connected_profiles_safe() function instead
CREATE POLICY "Users can view own profile only"
ON public.profiles
FOR SELECT
USING (user_id = auth.uid());

-- Add comment explaining the security model
COMMENT ON TABLE public.profiles IS 'User profiles with sensitive data (email, phone, ABN). Direct access restricted to profile owner only. For connected users, use get_connected_profiles_safe() function which returns limited fields.';
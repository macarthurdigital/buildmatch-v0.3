-- Ensure users can always view their own profile
-- Explicitly grant SELECT permission and create a simple policy

-- Grant explicit SELECT permission on profiles table (redundant but ensures it's there)
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT SELECT ON TABLE public.profiles TO anon;

-- Create a simple, direct policy that allows users to view their own profile
-- This policy uses OR logic with other policies, so if ANY policy allows, access is granted
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Also create for anon role (when using anon key with authenticated JWT)
CREATE POLICY "Anon users can view own profile"
ON public.profiles
FOR SELECT
TO anon
USING (user_id = auth.uid());

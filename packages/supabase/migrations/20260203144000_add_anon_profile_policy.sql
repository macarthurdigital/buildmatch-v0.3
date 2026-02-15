-- Add policy for anon role to view own profile
-- This is needed when using anon key with authenticated JWT
DROP POLICY IF EXISTS "Anon users can view own profile" ON public.profiles;

CREATE POLICY "Anon users can view own profile"
ON public.profiles
FOR SELECT
TO anon
USING (user_id = auth.uid());

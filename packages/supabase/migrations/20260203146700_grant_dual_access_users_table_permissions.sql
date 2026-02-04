-- Fix 403 when accessing dual_access_users (GET /rest/v1/dual_access_users)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT ON public.dual_access_users TO authenticated;
GRANT SELECT ON public.dual_access_users TO anon;

-- Update RLS policy to explicitly allow both anon and authenticated roles
DROP POLICY IF EXISTS "Users can view own dual access status" ON public.dual_access_users;

CREATE POLICY "Users can view own dual access status"
ON public.dual_access_users FOR SELECT
TO anon, authenticated
USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Fix 403 when accessing subcontractor_profiles (GET /rest/v1/subcontractor_profiles)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.subcontractor_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subcontractor_profiles TO anon;

-- The RLS policies in 20260203145000_fix_all_rls_policies.sql are already correct:
-- - "View own subcontractor profile" - allows users to view their own profile
-- - "Builders view subcontractor profiles" - allows builders to view all subcontractor profiles
-- - "Update own subcontractor profile" - allows users to update their own profile
-- No need to recreate them, just ensure grants are in place

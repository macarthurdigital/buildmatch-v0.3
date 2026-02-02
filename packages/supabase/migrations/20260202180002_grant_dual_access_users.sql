-- Fix 403 when creating jobs - the "Builders can insert jobs" policy references dual_access_users
-- RLS policy exists but authenticated role needs table-level GRANT to query dual_access_users

GRANT SELECT ON public.dual_access_users TO authenticated;

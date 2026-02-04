-- Fix 403 when accessing job_invites (GET /rest/v1/job_invites)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_invites TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_invites TO anon;

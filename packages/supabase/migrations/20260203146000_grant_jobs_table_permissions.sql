-- Fix 403 when creating jobs (POST /rest/v1/jobs)
-- RLS policies exist; authenticated role needs table-level GRANT on jobs table

GRANT SELECT, INSERT, UPDATE, DELETE ON public.jobs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.jobs TO anon;

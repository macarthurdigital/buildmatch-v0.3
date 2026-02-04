-- Fix 403 when accessing job milestones (HEAD /rest/v1/job_milestones)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_milestones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_milestones TO anon;

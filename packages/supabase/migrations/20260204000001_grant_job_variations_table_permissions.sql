-- Fix 403 when accessing job_variations (GET /rest/v1/job_variations)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_variations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_variations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_variations TO service_role;

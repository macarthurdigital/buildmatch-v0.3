-- Fix 42501 permission denied for table job_completion_requests
-- RLS policies exist; authenticated, anon, and service_role need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_completion_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_completion_requests TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_completion_requests TO service_role;

-- Fix 403 when accessing time logs (HEAD /rest/v1/time_logs)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_logs TO anon;

-- Fix 403 when accessing time_logs
-- RLS policies exist but authenticated role needs table-level GRANT

GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_logs TO authenticated;

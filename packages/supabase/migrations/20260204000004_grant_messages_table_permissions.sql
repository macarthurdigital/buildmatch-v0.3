-- Fix 42501 permission denied for table messages
-- RLS policies exist; authenticated, anon, and service_role need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO service_role;

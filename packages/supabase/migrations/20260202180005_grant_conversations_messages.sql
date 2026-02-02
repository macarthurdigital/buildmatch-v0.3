-- Fix 403 when accessing conversations and messages
-- RLS policies exist but authenticated role needs table-level GRANTs

GRANT SELECT, INSERT, UPDATE ON public.conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.messages TO authenticated;

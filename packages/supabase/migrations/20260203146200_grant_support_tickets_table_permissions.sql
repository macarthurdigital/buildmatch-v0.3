-- Fix 403 when accessing support tickets (GET /rest/v1/support_tickets)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_tickets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_tickets TO anon;

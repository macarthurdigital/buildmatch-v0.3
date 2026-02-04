-- Fix 403 when accessing notifications (GET /rest/v1/notifications)
-- RLS policies exist; authenticated, anon, and service_role roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO service_role;

-- Fix 403 when accessing user_badges (GET /rest/v1/user_badges)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT ON public.user_badges TO authenticated;
GRANT SELECT ON public.user_badges TO anon;

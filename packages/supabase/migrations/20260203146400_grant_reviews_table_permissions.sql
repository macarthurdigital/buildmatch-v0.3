-- Fix 403 when accessing reviews (GET /rest/v1/reviews)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO anon;

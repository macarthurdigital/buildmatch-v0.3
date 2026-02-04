-- Fix 403 when accessing site_visit_requests (GET /rest/v1/site_visit_requests)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_visit_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_visit_requests TO anon;

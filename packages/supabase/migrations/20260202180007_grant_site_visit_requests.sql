-- Fix 403 when accessing site_visit_requests
-- RLS policies exist but authenticated role needs table-level GRANT

GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_visit_requests TO authenticated;

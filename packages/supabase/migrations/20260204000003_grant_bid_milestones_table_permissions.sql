-- Fix 403 when accessing bid_milestones (GET /rest/v1/bid_milestones)
-- RLS policies exist; authenticated, anon, and service_role roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bid_milestones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bid_milestones TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bid_milestones TO service_role;

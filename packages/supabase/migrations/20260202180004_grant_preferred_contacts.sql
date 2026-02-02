-- Fix 403 when querying preferred_contacts
-- RLS policies exist but authenticated role needs table-level GRANT

GRANT SELECT, INSERT, DELETE ON public.preferred_contacts TO authenticated;

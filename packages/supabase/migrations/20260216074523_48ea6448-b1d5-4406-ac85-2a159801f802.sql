
-- Add new columns to tenders table
ALTER TABLE public.tenders
  ADD COLUMN suburb text,
  ADD COLUMN postcode text,
  ADD COLUMN state text,
  ADD COLUMN estimated_start_date date,
  ADD COLUMN estimated_duration text,
  ADD COLUMN pricing_type text DEFAULT 'lump_sum',
  ADD COLUMN site_visit_required boolean NOT NULL DEFAULT false,
  ADD COLUMN nda_required boolean NOT NULL DEFAULT false,
  ADD COLUMN documents_visibility text NOT NULL DEFAULT 'immediate',
  ADD COLUMN payment_terms text,
  ADD COLUMN deadline_time time;

-- Create tender_invites table for inviting specific subcontractors
CREATE TABLE public.tender_invites (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tender_id uuid NOT NULL REFERENCES public.tenders(id) ON DELETE CASCADE,
  subcontractor_id uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tender_id, subcontractor_id)
);

ALTER TABLE public.tender_invites ENABLE ROW LEVEL SECURITY;

-- Builders can manage invites on their own tenders
CREATE POLICY "Builders can manage tender invites"
ON public.tender_invites FOR ALL
USING (is_my_tender(tender_id))
WITH CHECK (is_my_tender(tender_id));

-- Subcontractors can view their own invites
CREATE POLICY "Subcontractors can view own tender invites"
ON public.tender_invites FOR SELECT
USING (subcontractor_id = get_my_profile_id());

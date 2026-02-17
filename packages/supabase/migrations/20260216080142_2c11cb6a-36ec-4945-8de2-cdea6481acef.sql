-- Scope items defined by builder when creating a tender
CREATE TABLE public.tender_scope_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tender_id uuid NOT NULL REFERENCES public.tenders(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  quantity numeric,
  uom text, -- unit of measure (lm, m2, ea, etc.)
  description text,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tender_scope_items ENABLE ROW LEVEL SECURITY;

-- Builders manage their own tender scope items
CREATE POLICY "Builders manage own tender scope items"
ON public.tender_scope_items FOR ALL
USING (public.is_my_tender(tender_id))
WITH CHECK (public.is_my_tender(tender_id));

-- Invited subs can view scope items
CREATE POLICY "Invited subs can view scope items"
ON public.tender_scope_items FOR SELECT
USING (
  public.is_tender_invited(tender_id)
  OR public.has_tender_response(tender_id)
  OR EXISTS (
    SELECT 1 FROM shareable_invite_claims sic
    JOIN shareable_invites si ON si.id = sic.invite_id
    WHERE si.tender_id = tender_scope_items.tender_id
      AND sic.profile_id = public.get_my_profile_id()
  )
);

-- Line items in a tender response (sub's pricing)
CREATE TABLE public.tender_response_line_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  response_id uuid NOT NULL REFERENCES public.tender_responses(id) ON DELETE CASCADE,
  scope_item_id uuid REFERENCES public.tender_scope_items(id) ON DELETE SET NULL, -- NULL for additional items added by sub
  item_name text NOT NULL,
  quantity numeric,
  uom text,
  unit_cost numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  is_additional boolean NOT NULL DEFAULT false, -- true = sub-added item
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tender_response_line_items ENABLE ROW LEVEL SECURITY;

-- Subs manage their own response line items
CREATE POLICY "Subs manage own response line items"
ON public.tender_response_line_items FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM tender_responses tr
    WHERE tr.id = tender_response_line_items.response_id
      AND tr.subcontractor_id = public.get_my_profile_id()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM tender_responses tr
    WHERE tr.id = tender_response_line_items.response_id
      AND tr.subcontractor_id = public.get_my_profile_id()
  )
);

-- Builders can view line items for responses on their tenders
CREATE POLICY "Builders view response line items on own tenders"
ON public.tender_response_line_items FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM tender_responses tr
    WHERE tr.id = tender_response_line_items.response_id
      AND public.is_my_tender(tr.tender_id)
  )
);

-- Add status to tender_responses for accept/decline
ALTER TABLE public.tender_responses
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS declined_at timestamptz,
  ADD COLUMN IF NOT EXISTS total_amount numeric;

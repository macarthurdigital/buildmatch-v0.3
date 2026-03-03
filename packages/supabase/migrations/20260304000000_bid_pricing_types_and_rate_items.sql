-- Extend bids.pricing_type to support cost_plus and schedule_of_rates, add margin_percent, create bid_rate_items, update time_logs RLS

-- 1.1 Extend bids.pricing_type and add margin_percent
ALTER TABLE public.bids DROP CONSTRAINT IF EXISTS bids_pricing_type_check;
ALTER TABLE public.bids ADD CONSTRAINT bids_pricing_type_check
  CHECK (pricing_type = ANY (ARRAY['fixed'::text, 'hourly'::text, 'cost_plus'::text, 'schedule_of_rates'::text]));

ALTER TABLE public.bids ADD COLUMN IF NOT EXISTS margin_percent NUMERIC DEFAULT NULL;

-- 1.2 Create bid_rate_items table for schedule_of_rates pricing
CREATE TABLE IF NOT EXISTS public.bid_rate_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bid_id UUID NOT NULL REFERENCES public.bids(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'each',
  unit_rate NUMERIC NOT NULL DEFAULT 0,
  estimated_quantity NUMERIC NOT NULL DEFAULT 0,
  line_total NUMERIC GENERATED ALWAYS AS (unit_rate * estimated_quantity) STORED,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS for bid_rate_items
ALTER TABLE public.bid_rate_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Bidders can manage own rate items" ON public.bid_rate_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.bids b
      WHERE b.id = bid_rate_items.bid_id
        AND b.subcontractor_id = public.get_my_profile_id()
    )
  );

CREATE POLICY "Builders can view rate items for their jobs" ON public.bid_rate_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.bids b
      JOIN public.jobs j ON j.id = b.job_id
      WHERE b.id = bid_rate_items.bid_id
        AND j.builder_id = public.get_my_profile_id()
    )
  );

-- 1.4 Update time_logs RLS: allow cost_plus in addition to hourly for timesheet inserts
DROP POLICY IF EXISTS "Subcontractors can insert time logs for accepted bids" ON public.time_logs;

CREATE POLICY "Subcontractors can insert time logs for accepted bids"
  ON public.time_logs FOR INSERT
  WITH CHECK (
    subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    AND bid_id IN (
      SELECT id FROM bids
      WHERE status = 'accepted'
        AND pricing_type IN ('hourly', 'cost_plus')
    )
  );

-- Stage 8: Refunds table, stripe_charge_id on payment_intents, job_milestones refunded status

-- 1. Add stripe_charge_id to payment_intents (for charge.refunded webhook lookup)
ALTER TABLE public.payment_intents
  ADD COLUMN IF NOT EXISTS stripe_charge_id TEXT;

CREATE INDEX IF NOT EXISTS idx_payment_intents_stripe_charge_id
  ON public.payment_intents (stripe_charge_id)
  WHERE stripe_charge_id IS NOT NULL;

-- 2. Add 'refunded' to job_milestones status
ALTER TABLE public.job_milestones DROP CONSTRAINT IF EXISTS job_milestones_status_check;

ALTER TABLE public.job_milestones
  ADD CONSTRAINT job_milestones_status_check
  CHECK (status IN ('pending', 'work_complete', 'approved', 'disputed', 'paid', 'refunded'));

COMMENT ON COLUMN public.job_milestones.status IS 'Milestone status: pending, work_complete, approved, disputed, paid, refunded (payment reversed)';

-- 3. Create refunds table
CREATE TABLE public.refunds (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  payment_intent_id UUID NOT NULL REFERENCES public.payment_intents(id) ON DELETE CASCADE,
  stripe_refund_id TEXT NOT NULL UNIQUE,
  amount NUMERIC NOT NULL,
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_refunds_payment_intent_id ON public.refunds(payment_intent_id);
CREATE INDEX idx_refunds_stripe_refund_id ON public.refunds(stripe_refund_id);

ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;

-- Builders can view refunds for their payment intents
CREATE POLICY "Builders can view refunds for their payment intents"
ON public.refunds
FOR SELECT
USING (
  payment_intent_id IN (
    SELECT id FROM public.payment_intents WHERE job_id IN (
      SELECT id FROM public.jobs WHERE builder_id IN (
        SELECT id FROM public.profiles WHERE user_id = auth.uid()
      )
    )
  )
);

-- Subcontractors can view refunds for payment intents on jobs they have accepted bid on
CREATE POLICY "Subcontractors can view refunds for their payment intents"
ON public.refunds
FOR SELECT
USING (
  payment_intent_id IN (
    SELECT id FROM public.payment_intents WHERE job_id IN (
      SELECT job_id FROM public.bids WHERE subcontractor_id IN (
        SELECT id FROM public.profiles WHERE user_id = auth.uid()
      ) AND status = 'accepted'
    )
  )
);

-- Service role can insert/update refunds (API and webhook)
CREATE POLICY "Service role can insert refunds"
ON public.refunds
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Service role can update refunds"
ON public.refunds
FOR UPDATE
USING (true)
WITH CHECK (true);

GRANT SELECT ON public.refunds TO service_role;
GRANT INSERT, UPDATE ON public.refunds TO service_role;

-- Refund requests: subcontractor requests refund; builder accepts/rejects/adjusts.
-- One pending request per payment_intent_id to avoid builder confusion.

CREATE TABLE public.refund_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  payment_intent_id UUID NOT NULL REFERENCES public.payment_intents(id) ON DELETE CASCADE,
  requested_by_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_dollars NUMERIC NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'adjusted')),
  builder_response_amount_dollars NUMERIC NULL,
  builder_response_reason TEXT NULL,
  responded_at TIMESTAMP WITH TIME ZONE NULL,
  responded_by_profile_id UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_refund_requests_job_id ON public.refund_requests(job_id);
CREATE INDEX idx_refund_requests_status ON public.refund_requests(status);
CREATE INDEX idx_refund_requests_payment_intent_id ON public.refund_requests(payment_intent_id);

-- One pending request per payment intent
CREATE UNIQUE INDEX idx_refund_requests_one_pending_per_pi
  ON public.refund_requests (payment_intent_id)
  WHERE status = 'pending';

COMMENT ON TABLE public.refund_requests IS 'Subcontractor refund requests; builder responds with accept/reject/adjust.';

ALTER TABLE public.refund_requests ENABLE ROW LEVEL SECURITY;

-- Subcontractors can insert for jobs where they have an accepted bid
CREATE POLICY "Subcontractors can create refund requests for their jobs"
ON public.refund_requests
FOR INSERT
WITH CHECK (
  requested_by_profile_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  )
  AND job_id IN (
    SELECT job_id FROM public.bids
    WHERE subcontractor_id IN (
      SELECT id FROM public.profiles WHERE user_id = auth.uid()
    )
    AND status = 'accepted'
  )
);

-- Subcontractors can view their own requests
CREATE POLICY "Subcontractors can view their refund requests"
ON public.refund_requests
FOR SELECT
USING (
  requested_by_profile_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  )
);

-- Builders can view requests for their jobs
CREATE POLICY "Builders can view refund requests for their jobs"
ON public.refund_requests
FOR SELECT
USING (
  job_id IN (
    SELECT id FROM public.jobs WHERE builder_id IN (
      SELECT id FROM public.profiles WHERE user_id = auth.uid()
    )
  )
);

-- Builders can update (respond) requests for their jobs
CREATE POLICY "Builders can update refund requests for their jobs"
ON public.refund_requests
FOR UPDATE
USING (
  job_id IN (
    SELECT id FROM public.jobs WHERE builder_id IN (
      SELECT id FROM public.profiles WHERE user_id = auth.uid()
    )
  )
)
WITH CHECK (true);

-- Service role for API
GRANT SELECT, INSERT, UPDATE ON public.refund_requests TO service_role;

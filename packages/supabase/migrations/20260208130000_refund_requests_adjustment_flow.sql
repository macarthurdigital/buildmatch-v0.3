-- Refund requests: add adjustment_proposed and adjustment_declined;
-- one "active" request per payment (pending or adjustment_proposed);
-- sub can UPDATE own request when status = adjustment_proposed.

-- Drop existing CHECK and unique index so we can replace them
ALTER TABLE public.refund_requests DROP CONSTRAINT IF EXISTS refund_requests_status_check;
DROP INDEX IF EXISTS public.idx_refund_requests_one_pending_per_pi;

-- Allow new statuses
ALTER TABLE public.refund_requests
  ADD CONSTRAINT refund_requests_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'adjusted', 'adjustment_proposed', 'adjustment_declined'));

-- One active request per payment (pending or awaiting sub response)
CREATE UNIQUE INDEX idx_refund_requests_one_active_per_pi
  ON public.refund_requests (payment_intent_id)
  WHERE status IN ('pending', 'adjustment_proposed');

-- Subcontractors can update their own request when it is a proposed adjustment (to accept or decline)
CREATE POLICY "Subcontractors can update own request when adjustment proposed"
ON public.refund_requests
FOR UPDATE
USING (
  requested_by_profile_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  )
  AND status = 'adjustment_proposed'
)
WITH CHECK (true);

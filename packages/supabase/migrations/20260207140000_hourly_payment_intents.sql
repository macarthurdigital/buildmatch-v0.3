-- Hourly job payments: allow payment_intents without a milestone (one per job)
-- When milestone_id IS NULL, the row represents payment for approved timesheets for that job.

-- 1. Make milestone_id nullable
ALTER TABLE public.payment_intents
  ALTER COLUMN milestone_id DROP NOT NULL;

-- 2. One hourly payment per job (partial unique index)
CREATE UNIQUE INDEX idx_payment_intents_hourly_one_per_job
  ON public.payment_intents (job_id)
  WHERE milestone_id IS NULL;

-- 3. Subcontractors can view payment intents for their hourly jobs (milestone_id IS NULL)
CREATE POLICY "Subcontractors can view payment intents for their hourly jobs"
ON public.payment_intents
FOR SELECT
USING (
  milestone_id IS NULL
  AND job_id IN (
    SELECT job_id FROM public.bids
    WHERE subcontractor_id IN (
      SELECT id FROM public.profiles WHERE user_id = auth.uid()
    )
    AND status = 'accepted'
  )
);

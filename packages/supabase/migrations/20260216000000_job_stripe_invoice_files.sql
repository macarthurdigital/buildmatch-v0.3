-- Stripe payment receipt PDFs: one row per (job, payment_intent) for idempotency and traceability.
-- Backend (webhook) writes here and inserts into job_depot_files so builder and subcontractor both see the file.
CREATE TABLE public.job_stripe_invoice_files (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  payment_intent_id UUID NOT NULL REFERENCES public.payment_intents(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(job_id, payment_intent_id)
);

CREATE INDEX idx_job_stripe_invoice_files_job_id ON public.job_stripe_invoice_files(job_id);
CREATE INDEX idx_job_stripe_invoice_files_payment_intent_id ON public.job_stripe_invoice_files(payment_intent_id);

ALTER TABLE public.job_stripe_invoice_files ENABLE ROW LEVEL SECURITY;

-- Builders can view records for their jobs
CREATE POLICY "Builders can view stripe invoice files on own jobs"
  ON public.job_stripe_invoice_files FOR SELECT
  USING (
    job_id IN (SELECT j.id FROM jobs j WHERE j.builder_id = get_my_profile_id())
  );

-- Subcontractors can view records for jobs where they have an accepted bid
CREATE POLICY "Subcontractors can view stripe invoice files on accepted jobs"
  ON public.job_stripe_invoice_files FOR SELECT
  USING (
    job_id IN (
      SELECT b.job_id FROM bids b
      WHERE b.subcontractor_id = get_my_profile_id() AND b.status = 'accepted'
    )
  );

-- No user-facing INSERT/UPDATE: only backend (service role) inserts. No policy = users cannot insert.

-- Allow uploads to job-depot-files when path starts with stripe-invoices/
-- (Backend webhook uses this path; only backend should create these files.)
CREATE POLICY "Allow stripe invoice uploads to depot bucket"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'job-depot-files'
    AND (storage.foldername(name))[1] = 'stripe-invoices'
  );

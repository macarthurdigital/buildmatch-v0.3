-- Allow 14 days in jobs.payment_terms_days so builder-selected 14-day terms are stored and shown on contract
ALTER TABLE public.jobs
  DROP CONSTRAINT IF EXISTS jobs_payment_terms_days_allowed_check;

ALTER TABLE public.jobs
  ADD CONSTRAINT jobs_payment_terms_days_allowed_check
  CHECK (
    payment_terms_days IS NULL
    OR payment_terms_days IN (14, 30, 45, 60)
  );

COMMENT ON COLUMN public.jobs.payment_terms_days IS 'Payment terms in days (null = standard 7 days; allowed: 14, 30, 45, 60)';

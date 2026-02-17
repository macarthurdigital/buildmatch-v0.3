
-- Add payment terms column to jobs table
ALTER TABLE public.jobs ADD COLUMN payment_terms_days integer DEFAULT NULL;

COMMENT ON COLUMN public.jobs.payment_terms_days IS 'Non-standard payment terms in days (null = standard 30 days)';

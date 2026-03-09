-- Align job and tender payment terms with the new allowed values

-- Jobs: standard/default is now 14 days, so only store non-standard values.
UPDATE public.jobs
SET payment_terms_days = CASE
  WHEN payment_terms_days IN (90, 120) THEN 60
  WHEN payment_terms_days = 14 THEN NULL
  ELSE payment_terms_days
END
WHERE payment_terms_days IN (14, 90, 120);

ALTER TABLE public.jobs
  DROP CONSTRAINT IF EXISTS jobs_payment_terms_days_allowed_check;

ALTER TABLE public.jobs
  ADD CONSTRAINT jobs_payment_terms_days_allowed_check
  CHECK (
    payment_terms_days IS NULL
    OR payment_terms_days IN (30, 45, 60)
  );

COMMENT ON COLUMN public.jobs.payment_terms_days IS 'Non-standard payment terms in days (null = standard 14 days; allowed values: 30, 45, 60)';

-- Tenders: allowed values are stored directly as text.
UPDATE public.tenders
SET payment_terms = CASE TRIM(payment_terms)
  WHEN '7' THEN '14'
  WHEN '30+' THEN '60'
  ELSE TRIM(payment_terms)
END
WHERE payment_terms IS NOT NULL;

ALTER TABLE public.tenders
  DROP CONSTRAINT IF EXISTS tenders_payment_terms_allowed_check;

ALTER TABLE public.tenders
  ADD CONSTRAINT tenders_payment_terms_allowed_check
  CHECK (
    payment_terms IS NULL
    OR payment_terms IN ('14', '30', '45', '60')
  );

COMMENT ON COLUMN public.tenders.payment_terms IS 'Optional payment terms in days (allowed values: 14, 30, 45, 60)';

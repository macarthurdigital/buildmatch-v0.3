-- Add start date request columns for builder/subcontractor agreement flow

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS proposed_start_date date;

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS confirmed_start_date date;

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS builder_suggested_start_date date;

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS start_date_status text DEFAULT 'none';

COMMENT ON COLUMN public.jobs.proposed_start_date IS 'Start date proposed by subcontractor (awaiting builder approval).';
COMMENT ON COLUMN public.jobs.confirmed_start_date IS 'Start date confirmed by both parties.';
COMMENT ON COLUMN public.jobs.builder_suggested_start_date IS 'Alternate start date suggested by builder.';
COMMENT ON COLUMN public.jobs.start_date_status IS 'Start date request status: none | proposed | approved | alternate_proposed.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'jobs_start_date_status_check'
  ) THEN
    ALTER TABLE public.jobs
      ADD CONSTRAINT jobs_start_date_status_check
      CHECK (start_date_status IN ('none', 'proposed', 'approved', 'alternate_proposed'));
  END IF;
END;
$$;


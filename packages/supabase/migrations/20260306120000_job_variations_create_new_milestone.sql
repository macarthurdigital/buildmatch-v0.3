-- Add columns to job_variations for "create new milestone" option
ALTER TABLE public.job_variations
  ADD COLUMN IF NOT EXISTS create_new_milestone boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS new_milestone_title text;

COMMENT ON COLUMN public.job_variations.create_new_milestone IS 'When true, approval creates a new milestone with the variation amount instead of merging into an existing one';
COMMENT ON COLUMN public.job_variations.new_milestone_title IS 'Optional suggested title for the new milestone when create_new_milestone is true';

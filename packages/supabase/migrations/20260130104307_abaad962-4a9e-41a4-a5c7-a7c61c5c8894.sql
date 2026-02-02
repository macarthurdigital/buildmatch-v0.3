-- Add milestone_id column to job_variations to link variations to specific milestones
ALTER TABLE public.job_variations 
ADD COLUMN milestone_id uuid REFERENCES public.job_milestones(id) ON DELETE SET NULL;

-- Add index for faster lookups
CREATE INDEX idx_job_variations_milestone_id ON public.job_variations(milestone_id);

-- Add comment for documentation
COMMENT ON COLUMN public.job_variations.milestone_id IS 'Optional link to a specific milestone that this variation applies to';
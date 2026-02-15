
-- Add published_at timestamp to track when a defect is shared with the subcontractor
ALTER TABLE public.project_defects
ADD COLUMN published_at timestamptz DEFAULT NULL;

-- Add RLS policy so subcontractors can view defects published to their jobs
CREATE POLICY "Subcontractors can view published defects for their jobs"
ON public.project_defects
FOR SELECT
USING (
  published_at IS NOT NULL
  AND job_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.bids b
    WHERE b.job_id = project_defects.job_id
      AND b.status = 'accepted'
      AND b.subcontractor_id = public.get_my_profile_id()
  )
);

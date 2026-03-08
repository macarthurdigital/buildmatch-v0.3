-- Allow subcontractors with an accepted bid to update jobs (for start date propose/approve flow).
-- Builders already have "Builders update own jobs"; this adds the subcontractor path.

CREATE POLICY "Subcontractors can update start date on accepted jobs"
ON public.jobs
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.bids b
    WHERE b.job_id = jobs.id
      AND b.subcontractor_id = public.get_my_profile_id()
      AND b.status = 'accepted'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.bids b
    WHERE b.job_id = jobs.id
      AND b.subcontractor_id = public.get_my_profile_id()
      AND b.status = 'accepted'
  )
);

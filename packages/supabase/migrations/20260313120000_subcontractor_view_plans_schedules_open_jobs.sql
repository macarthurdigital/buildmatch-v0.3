-- Allow authenticated users to view plan and schedule assignments on open jobs
-- so subcontractors can see plans/schedules when pricing before bid acceptance.
-- Builders already have full access to their own jobs; accepted-bid subcontractors
-- still use "Subcontractors can view assigned job docs" for full document access.
CREATE POLICY "Authenticated can view plans and schedules for open jobs"
ON public.job_document_assignments
FOR SELECT
USING (
  get_my_profile_id() IS NOT NULL
  AND document_type IN ('plan', 'schedule')
  AND job_id IN (SELECT id FROM public.jobs WHERE status = 'open')
);

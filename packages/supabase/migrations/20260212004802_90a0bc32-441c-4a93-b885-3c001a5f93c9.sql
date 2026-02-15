
-- Allow site managers to view calendar events for their assigned projects
CREATE POLICY "Site managers can view calendar events on assigned projects"
ON public.calendar_events
FOR SELECT
USING (
  project_id IS NOT NULL
  AND project_id = ANY(get_site_manager_project_ids())
  AND site_manager_has_permission('view_calendar')
);

-- Also allow viewing job-linked events where the job belongs to an assigned project
CREATE POLICY "Site managers can view job calendar events on assigned projects"
ON public.calendar_events
FOR SELECT
USING (
  job_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM jobs j
    WHERE j.id = calendar_events.job_id
      AND j.project_id = ANY(get_site_manager_project_ids())
  )
  AND site_manager_has_permission('view_calendar')
);

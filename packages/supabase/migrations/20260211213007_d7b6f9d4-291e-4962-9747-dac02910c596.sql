
-- Junction table linking project documents to jobs (many-to-many)
CREATE TABLE public.job_document_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL,
  document_name TEXT NOT NULL,
  document_url TEXT NOT NULL,
  document_type TEXT NOT NULL CHECK (document_type IN ('plan', 'schedule', 'photo')),
  assigned_by UUID NOT NULL REFERENCES public.profiles(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(job_id, document_id)
);

-- Enable RLS
ALTER TABLE public.job_document_assignments ENABLE ROW LEVEL SECURITY;

-- Builders can manage document assignments on their own jobs
CREATE POLICY "Builders can manage doc assignments on own jobs"
ON public.job_document_assignments
FOR ALL
USING (
  job_id IN (
    SELECT j.id FROM jobs j WHERE j.builder_id = get_my_profile_id()
  )
)
WITH CHECK (
  job_id IN (
    SELECT j.id FROM jobs j WHERE j.builder_id = get_my_profile_id()
  )
);

-- Subcontractors with accepted bids can view doc assignments
CREATE POLICY "Subcontractors can view assigned job docs"
ON public.job_document_assignments
FOR SELECT
USING (
  job_id IN (
    SELECT b.job_id FROM bids b
    WHERE b.subcontractor_id = get_my_profile_id()
    AND b.status = 'accepted'
  )
);

-- Site managers can view doc assignments on assigned projects
CREATE POLICY "Site managers can view doc assignments"
ON public.job_document_assignments
FOR SELECT
USING (
  job_id IN (
    SELECT j.id FROM jobs j
    WHERE j.project_id = ANY(get_site_manager_project_ids())
    AND site_manager_has_permission('view_jobs')
  )
);

-- Index for faster lookups
CREATE INDEX idx_job_document_assignments_job_id ON public.job_document_assignments(job_id);
CREATE INDEX idx_job_document_assignments_document_id ON public.job_document_assignments(document_id);

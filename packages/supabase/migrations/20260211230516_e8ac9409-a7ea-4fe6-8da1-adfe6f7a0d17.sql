
-- Defect version snapshots: every save creates a timestamped record
CREATE TABLE public.defect_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  defect_id UUID NOT NULL REFERENCES public.project_defects(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL DEFAULT 1,
  changed_by UUID NOT NULL REFERENCES public.profiles(id),
  change_summary TEXT NOT NULL,
  -- Snapshot of defect state at this point
  status TEXT NOT NULL,
  priority TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  builder_notes TEXT,
  resolution_notes TEXT,
  assigned_to UUID REFERENCES public.profiles(id),
  job_id UUID REFERENCES public.jobs(id),
  photos TEXT[] DEFAULT '{}'::TEXT[],
  markup_url TEXT,
  published_at TIMESTAMPTZ,
  -- Metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for fast lookup by defect
CREATE INDEX idx_defect_versions_defect_id ON public.defect_versions(defect_id);
CREATE INDEX idx_defect_versions_job_id ON public.defect_versions(job_id);

-- Enable RLS
ALTER TABLE public.defect_versions ENABLE ROW LEVEL SECURITY;

-- Builders can manage versions on their project defects
CREATE POLICY "Builders can manage defect versions"
ON public.defect_versions
FOR ALL
USING (
  defect_id IN (
    SELECT pd.id FROM project_defects pd
    JOIN builder_projects bp ON bp.id = pd.project_id
    WHERE bp.builder_id = get_my_profile_id()
  )
)
WITH CHECK (
  defect_id IN (
    SELECT pd.id FROM project_defects pd
    JOIN builder_projects bp ON bp.id = pd.project_id
    WHERE bp.builder_id = get_my_profile_id()
  )
);

-- Subcontractors can view versions for published defects assigned to their jobs
CREATE POLICY "Subcontractors can view published defect versions"
ON public.defect_versions
FOR SELECT
USING (
  job_id IS NOT NULL
  AND published_at IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM bids b
    WHERE b.job_id = defect_versions.job_id
    AND b.status = 'accepted'
    AND b.subcontractor_id = get_my_profile_id()
  )
);

-- Subcontractors can insert versions (for resolution updates)
CREATE POLICY "Subcontractors can insert versions on assigned defects"
ON public.defect_versions
FOR INSERT
WITH CHECK (
  defect_id IN (
    SELECT pd.id FROM project_defects pd
    WHERE pd.assigned_to = get_my_profile_id()
  )
);

-- Site managers can view versions on assigned projects
CREATE POLICY "Site managers can view defect versions"
ON public.defect_versions
FOR SELECT
USING (
  defect_id IN (
    SELECT pd.id FROM project_defects pd
    WHERE pd.project_id = ANY(get_site_manager_project_ids())
    AND site_manager_has_permission('view_jobs')
  )
);

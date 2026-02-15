
-- =============================================
-- FEATURE 1: Professional Project Status Reports
-- =============================================

CREATE TABLE public.project_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  report_month date NOT NULL, -- first day of the month covered
  share_token text UNIQUE DEFAULT md5(random()::text || clock_timestamp()::text),
  report_data jsonb NOT NULL DEFAULT '{}'::jsonb, -- curated photos, budget data, milestones
  generated_type text NOT NULL DEFAULT 'manual' CHECK (generated_type IN ('manual', 'auto')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.project_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Builders can manage own project reports"
  ON public.project_reports FOR ALL
  USING (project_id IN (SELECT id FROM builder_projects WHERE builder_id = get_my_profile_id()))
  WITH CHECK (project_id IN (SELECT id FROM builder_projects WHERE builder_id = get_my_profile_id()));

CREATE POLICY "Site managers can view reports on assigned projects"
  ON public.project_reports FOR SELECT
  USING (project_id = ANY(get_site_manager_project_ids()) AND site_manager_has_permission('view_jobs'));

CREATE TRIGGER set_project_reports_updated_at
  BEFORE UPDATE ON public.project_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =============================================
-- FEATURE 2: Defect & Snagging Management
-- =============================================

CREATE TYPE public.defect_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');
CREATE TYPE public.defect_priority AS ENUM ('low', 'medium', 'high', 'critical');

CREATE TABLE public.project_defects (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  job_id uuid REFERENCES public.jobs(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  assigned_to uuid REFERENCES public.profiles(id), -- subcontractor
  plan_image_url text NOT NULL, -- the plan/photo being annotated
  pin_x numeric NOT NULL, -- percentage X (0-100)
  pin_y numeric NOT NULL, -- percentage Y (0-100)
  title text NOT NULL,
  description text,
  photos text[] DEFAULT '{}'::text[], -- evidence photos
  priority defect_priority NOT NULL DEFAULT 'medium',
  status defect_status NOT NULL DEFAULT 'open',
  builder_notes text, -- notes for the sub to read
  resolution_notes text, -- sub's resolution notes
  resolved_at timestamptz,
  resolved_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.project_defects ENABLE ROW LEVEL SECURITY;

-- Builders can fully manage defects on their projects
CREATE POLICY "Builders can manage defects on own projects"
  ON public.project_defects FOR ALL
  USING (project_id IN (SELECT id FROM builder_projects WHERE builder_id = get_my_profile_id()))
  WITH CHECK (project_id IN (SELECT id FROM builder_projects WHERE builder_id = get_my_profile_id()));

-- Site managers can create and view defects on assigned projects
CREATE POLICY "Site managers can view defects on assigned projects"
  ON public.project_defects FOR SELECT
  USING (project_id = ANY(get_site_manager_project_ids()) AND site_manager_has_permission('view_jobs'));

CREATE POLICY "Site managers can create defects on assigned projects"
  ON public.project_defects FOR INSERT
  WITH CHECK (project_id = ANY(get_site_manager_project_ids()) AND site_manager_has_permission('view_jobs'));

CREATE POLICY "Site managers can update defects on assigned projects"
  ON public.project_defects FOR UPDATE
  USING (project_id = ANY(get_site_manager_project_ids()) AND site_manager_has_permission('view_jobs'));

-- Assigned subcontractors can view and update their defects
CREATE POLICY "Subcontractors can view assigned defects"
  ON public.project_defects FOR SELECT
  USING (assigned_to = get_my_profile_id());

CREATE POLICY "Subcontractors can update assigned defects"
  ON public.project_defects FOR UPDATE
  USING (assigned_to = get_my_profile_id());

CREATE TRIGGER set_project_defects_updated_at
  BEFORE UPDATE ON public.project_defects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Storage bucket for defect photos
INSERT INTO storage.buckets (id, name, public) VALUES ('defect-photos', 'defect-photos', true);

CREATE POLICY "Authenticated users can upload defect photos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'defect-photos');

CREATE POLICY "Anyone can view defect photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'defect-photos');

CREATE POLICY "Authenticated users can delete own defect photos"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'defect-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

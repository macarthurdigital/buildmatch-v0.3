-- Add configurable permissions to site manager memberships
ALTER TABLE public.builder_company_memberships 
ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{
  "view_jobs": true,
  "view_messages": true,
  "view_calendar": true,
  "view_site_diary": true,
  "view_invoices": true,
  "view_client_invoices": true,
  "view_margins": false,
  "edit_jobs": false,
  "approve_payments": false
}'::jsonb;

-- Create project assignments table to scope site managers to specific projects
CREATE TABLE public.builder_company_project_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id UUID NOT NULL REFERENCES public.builder_company_memberships(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(membership_id, project_id)
);

-- Enable RLS
ALTER TABLE public.builder_company_project_assignments ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is company admin for a membership
CREATE OR REPLACE FUNCTION public.is_company_admin_for_membership(p_membership_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM builder_company_memberships m1
    JOIN builder_company_memberships m2 ON m1.company_id = m2.company_id
    WHERE m2.id = p_membership_id
      AND m1.profile_id = get_my_profile_id()
      AND m1.role = 'admin'
      AND m1.status = 'active'
  );
$$;

-- Helper function to get site manager's assigned project IDs
CREATE OR REPLACE FUNCTION public.get_site_manager_project_ids()
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(pa.project_id), ARRAY[]::UUID[])
  FROM builder_company_project_assignments pa
  JOIN builder_company_memberships m ON pa.membership_id = m.id
  WHERE m.profile_id = get_my_profile_id()
    AND m.status = 'active'
    AND m.role = 'site_manager';
$$;

-- Helper to check if site manager has specific permission
CREATE OR REPLACE FUNCTION public.site_manager_has_permission(p_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM builder_company_memberships m
    WHERE m.profile_id = get_my_profile_id()
      AND m.status = 'active'
      AND m.role = 'site_manager'
      AND (m.permissions->p_permission)::boolean = true
  );
$$;

-- RLS Policies for project assignments
CREATE POLICY "Company admins can manage project assignments"
ON public.builder_company_project_assignments
FOR ALL
USING (is_company_admin_for_membership(membership_id))
WITH CHECK (is_company_admin_for_membership(membership_id));

CREATE POLICY "Site managers can view own assignments"
ON public.builder_company_project_assignments
FOR SELECT
USING (
  membership_id IN (
    SELECT id FROM builder_company_memberships 
    WHERE profile_id = get_my_profile_id()
  )
);

-- Update builder_projects RLS to allow site managers to view assigned projects
CREATE POLICY "Site managers can view assigned projects"
ON public.builder_projects
FOR SELECT
USING (id = ANY(get_site_manager_project_ids()));

-- Update jobs RLS to allow site managers to view jobs on assigned projects
CREATE POLICY "Site managers can view jobs on assigned projects"
ON public.jobs
FOR SELECT
USING (
  project_id = ANY(get_site_manager_project_ids())
  AND site_manager_has_permission('view_jobs')
);
-- Stage 8: Project Budget
-- Budget tables, manage_budgeting permission, new columns on invoices/milestones/time_logs/jobs.
-- No RPC get_project_budget_actuals; no auto-link triggers.

-- ============================================================
-- 1. Add manage_budgeting to site manager permissions default
-- ============================================================
ALTER TABLE public.builder_company_memberships
  ALTER COLUMN permissions SET DEFAULT '{
    "view_jobs": true,
    "view_messages": true,
    "view_calendar": true,
    "view_site_diary": true,
    "view_invoices": true,
    "view_client_invoices": true,
    "view_margins": false,
    "edit_jobs": false,
    "approve_payments": false,
    "manage_budgeting": false
  }'::jsonb;

-- Ensure existing rows have the key (so site_manager_has_permission works)
UPDATE public.builder_company_memberships
SET permissions = jsonb_set(COALESCE(permissions, '{}'::jsonb), '{manage_budgeting}', 'false'::jsonb, true)
WHERE permissions IS NULL OR NOT (permissions ? 'manage_budgeting');

-- ============================================================
-- 2. Budget tables
-- ============================================================

CREATE TABLE public.project_budget_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.project_budget_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID NOT NULL REFERENCES public.project_budget_categories(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  cost_code TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  budgeted_amount NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.project_budget_modifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  item_id UUID NOT NULL REFERENCES public.project_budget_items(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  previous_amount NUMERIC NOT NULL,
  new_amount NUMERIC NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_project_budget_categories_project_id ON public.project_budget_categories(project_id);
CREATE INDEX idx_project_budget_items_project_id ON public.project_budget_items(project_id);
CREATE INDEX idx_project_budget_items_category_id ON public.project_budget_items(category_id);
CREATE INDEX idx_project_budget_modifications_project_id ON public.project_budget_modifications(project_id);
CREATE INDEX idx_project_budget_modifications_item_id ON public.project_budget_modifications(item_id);

-- Triggers for updated_at
CREATE TRIGGER update_project_budget_categories_updated_at
  BEFORE UPDATE ON public.project_budget_categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_project_budget_items_updated_at
  BEFORE UPDATE ON public.project_budget_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- 3. RLS for budget tables
-- ============================================================

ALTER TABLE public.project_budget_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_budget_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_budget_modifications ENABLE ROW LEVEL SECURITY;

-- Builders: full CRUD on own projects
CREATE POLICY "Builders can manage budget categories on own projects"
  ON public.project_budget_categories FOR ALL
  USING (project_id IN (SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()))
  WITH CHECK (project_id IN (SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()));

CREATE POLICY "Builders can manage budget items on own projects"
  ON public.project_budget_items FOR ALL
  USING (project_id IN (SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()))
  WITH CHECK (project_id IN (SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()));

CREATE POLICY "Builders can manage budget modifications on own projects"
  ON public.project_budget_modifications FOR ALL
  USING (project_id IN (SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()))
  WITH CHECK (project_id IN (SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()));

-- Site managers with manage_budgeting: full CRUD on assigned projects
CREATE POLICY "Site managers with manage_budgeting can manage budget categories"
  ON public.project_budget_categories FOR ALL
  USING (
    project_id = ANY(get_site_manager_project_ids())
    AND site_manager_has_permission('manage_budgeting')
  )
  WITH CHECK (
    project_id = ANY(get_site_manager_project_ids())
    AND site_manager_has_permission('manage_budgeting')
  );

CREATE POLICY "Site managers with manage_budgeting can manage budget items"
  ON public.project_budget_items FOR ALL
  USING (
    project_id = ANY(get_site_manager_project_ids())
    AND site_manager_has_permission('manage_budgeting')
  )
  WITH CHECK (
    project_id = ANY(get_site_manager_project_ids())
    AND site_manager_has_permission('manage_budgeting')
  );

CREATE POLICY "Site managers with manage_budgeting can manage budget modifications"
  ON public.project_budget_modifications FOR ALL
  USING (
    project_id = ANY(get_site_manager_project_ids())
    AND site_manager_has_permission('manage_budgeting')
  )
  WITH CHECK (
    project_id = ANY(get_site_manager_project_ids())
    AND site_manager_has_permission('manage_budgeting')
  );

-- ============================================================
-- 4. New columns on existing tables
-- ============================================================

ALTER TABLE public.project_invoices
  ADD COLUMN IF NOT EXISTS budget_item_id UUID REFERENCES public.project_budget_items(id) ON DELETE SET NULL;

ALTER TABLE public.job_milestones
  ADD COLUMN IF NOT EXISTS budget_item_id UUID REFERENCES public.project_budget_items(id) ON DELETE SET NULL;

ALTER TABLE public.time_logs
  ADD COLUMN IF NOT EXISTS budget_item_id UUID REFERENCES public.project_budget_items(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS materials_margin_applied NUMERIC DEFAULT 0;

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS default_budget_item_id UUID REFERENCES public.project_budget_items(id) ON DELETE SET NULL;

ALTER TABLE public.builder_projects
  ADD COLUMN IF NOT EXISTS default_margin_percent NUMERIC;

CREATE INDEX IF NOT EXISTS idx_project_invoices_budget_item_id ON public.project_invoices(budget_item_id);
CREATE INDEX IF NOT EXISTS idx_job_milestones_budget_item_id ON public.job_milestones(budget_item_id);
CREATE INDEX IF NOT EXISTS idx_time_logs_budget_item_id ON public.time_logs(budget_item_id);
CREATE INDEX IF NOT EXISTS idx_jobs_default_budget_item_id ON public.jobs(default_budget_item_id);

-- Grant access (RLS still applies for authenticated)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_budget_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_budget_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_budget_modifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_budget_categories TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_budget_items TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_budget_modifications TO service_role;

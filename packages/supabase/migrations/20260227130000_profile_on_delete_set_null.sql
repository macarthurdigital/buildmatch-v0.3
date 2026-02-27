-- Profile foreign keys: ON DELETE SET NULL
-- Enables user/profile deletion while preserving business data (invoices, defects, issues, etc.).

-- project_invoices.uploaded_by
ALTER TABLE public.project_invoices ALTER COLUMN uploaded_by DROP NOT NULL;
ALTER TABLE public.project_invoices DROP CONSTRAINT IF EXISTS project_invoices_uploaded_by_fkey;
ALTER TABLE public.project_invoices
  ADD CONSTRAINT project_invoices_uploaded_by_fkey
  FOREIGN KEY (uploaded_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- project_invoices.subcontractor_id (already nullable)
ALTER TABLE public.project_invoices DROP CONSTRAINT IF EXISTS project_invoices_subcontractor_id_fkey;
ALTER TABLE public.project_invoices
  ADD CONSTRAINT project_invoices_subcontractor_id_fkey
  FOREIGN KEY (subcontractor_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- client_invoices.created_by
ALTER TABLE public.client_invoices ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.client_invoices DROP CONSTRAINT IF EXISTS client_invoices_created_by_fkey;
ALTER TABLE public.client_invoices
  ADD CONSTRAINT client_invoices_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- tenders.builder_id
ALTER TABLE public.tenders ALTER COLUMN builder_id DROP NOT NULL;
ALTER TABLE public.tenders DROP CONSTRAINT IF EXISTS tenders_builder_id_fkey;
ALTER TABLE public.tenders
  ADD CONSTRAINT tenders_builder_id_fkey
  FOREIGN KEY (builder_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- tender_responses.subcontractor_id
ALTER TABLE public.tender_responses ALTER COLUMN subcontractor_id DROP NOT NULL;
ALTER TABLE public.tender_responses DROP CONSTRAINT IF EXISTS tender_responses_subcontractor_id_fkey;
ALTER TABLE public.tender_responses
  ADD CONSTRAINT tender_responses_subcontractor_id_fkey
  FOREIGN KEY (subcontractor_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- shareable_invites.created_by
ALTER TABLE public.shareable_invites ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.shareable_invites DROP CONSTRAINT IF EXISTS shareable_invites_created_by_fkey;
ALTER TABLE public.shareable_invites
  ADD CONSTRAINT shareable_invites_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- shareable_invite_claims.profile_id
ALTER TABLE public.shareable_invite_claims ALTER COLUMN profile_id DROP NOT NULL;
ALTER TABLE public.shareable_invite_claims DROP CONSTRAINT IF EXISTS shareable_invite_claims_profile_id_fkey;
ALTER TABLE public.shareable_invite_claims
  ADD CONSTRAINT shareable_invite_claims_profile_id_fkey
  FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- tender_invites.subcontractor_id
ALTER TABLE public.tender_invites ALTER COLUMN subcontractor_id DROP NOT NULL;
ALTER TABLE public.tender_invites DROP CONSTRAINT IF EXISTS tender_invites_subcontractor_id_fkey;
ALTER TABLE public.tender_invites
  ADD CONSTRAINT tender_invites_subcontractor_id_fkey
  FOREIGN KEY (subcontractor_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- subcontractor_capacity.profile_id
ALTER TABLE public.subcontractor_capacity ALTER COLUMN profile_id DROP NOT NULL;
ALTER TABLE public.subcontractor_capacity DROP CONSTRAINT IF EXISTS subcontractor_capacity_profile_id_fkey;
ALTER TABLE public.subcontractor_capacity
  ADD CONSTRAINT subcontractor_capacity_profile_id_fkey
  FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- job_depot_folders.created_by
ALTER TABLE public.job_depot_folders ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.job_depot_folders DROP CONSTRAINT IF EXISTS job_depot_folders_created_by_fkey;
ALTER TABLE public.job_depot_folders
  ADD CONSTRAINT job_depot_folders_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- job_depot_files.uploaded_by
ALTER TABLE public.job_depot_files ALTER COLUMN uploaded_by DROP NOT NULL;
ALTER TABLE public.job_depot_files DROP CONSTRAINT IF EXISTS job_depot_files_uploaded_by_fkey;
ALTER TABLE public.job_depot_files
  ADD CONSTRAINT job_depot_files_uploaded_by_fkey
  FOREIGN KEY (uploaded_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- defect_versions.changed_by
ALTER TABLE public.defect_versions ALTER COLUMN changed_by DROP NOT NULL;
ALTER TABLE public.defect_versions DROP CONSTRAINT IF EXISTS defect_versions_changed_by_fkey;
ALTER TABLE public.defect_versions
  ADD CONSTRAINT defect_versions_changed_by_fkey
  FOREIGN KEY (changed_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- defect_versions.assigned_to (already nullable)
ALTER TABLE public.defect_versions DROP CONSTRAINT IF EXISTS defect_versions_assigned_to_fkey;
ALTER TABLE public.defect_versions
  ADD CONSTRAINT defect_versions_assigned_to_fkey
  FOREIGN KEY (assigned_to) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- job_document_assignments.assigned_by
ALTER TABLE public.job_document_assignments ALTER COLUMN assigned_by DROP NOT NULL;
ALTER TABLE public.job_document_assignments DROP CONSTRAINT IF EXISTS job_document_assignments_assigned_by_fkey;
ALTER TABLE public.job_document_assignments
  ADD CONSTRAINT job_document_assignments_assigned_by_fkey
  FOREIGN KEY (assigned_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- project_reports.created_by
ALTER TABLE public.project_reports ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.project_reports DROP CONSTRAINT IF EXISTS project_reports_created_by_fkey;
ALTER TABLE public.project_reports
  ADD CONSTRAINT project_reports_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- project_defects.created_by
ALTER TABLE public.project_defects ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE public.project_defects DROP CONSTRAINT IF EXISTS project_defects_created_by_fkey;
ALTER TABLE public.project_defects
  ADD CONSTRAINT project_defects_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- project_defects.assigned_to (already nullable)
ALTER TABLE public.project_defects DROP CONSTRAINT IF EXISTS project_defects_assigned_to_fkey;
ALTER TABLE public.project_defects
  ADD CONSTRAINT project_defects_assigned_to_fkey
  FOREIGN KEY (assigned_to) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- project_defects.resolved_by (already nullable)
ALTER TABLE public.project_defects DROP CONSTRAINT IF EXISTS project_defects_resolved_by_fkey;
ALTER TABLE public.project_defects
  ADD CONSTRAINT project_defects_resolved_by_fkey
  FOREIGN KEY (resolved_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- job_issues.reporter_id
ALTER TABLE public.job_issues ALTER COLUMN reporter_id DROP NOT NULL;
ALTER TABLE public.job_issues DROP CONSTRAINT IF EXISTS job_issues_reporter_id_fkey;
ALTER TABLE public.job_issues
  ADD CONSTRAINT job_issues_reporter_id_fkey
  FOREIGN KEY (reporter_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- job_issues.reported_party_id (already nullable)
ALTER TABLE public.job_issues DROP CONSTRAINT IF EXISTS job_issues_reported_party_id_fkey;
ALTER TABLE public.job_issues
  ADD CONSTRAINT job_issues_reported_party_id_fkey
  FOREIGN KEY (reported_party_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- job_issues.resolved_by (already nullable)
ALTER TABLE public.job_issues DROP CONSTRAINT IF EXISTS job_issues_resolved_by_fkey;
ALTER TABLE public.job_issues
  ADD CONSTRAINT job_issues_resolved_by_fkey
  FOREIGN KEY (resolved_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

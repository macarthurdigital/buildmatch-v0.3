-- Allow site managers to insert project_invoices for their assigned projects
-- (Builders already can via "Builders can insert project invoices";
--  this fixes 403 when a site manager uploads an invoice.)
CREATE POLICY "Site managers can insert project invoices"
  ON public.project_invoices FOR INSERT
  WITH CHECK (
    project_id = ANY(public.get_site_manager_project_ids())
    AND public.site_manager_has_permission('view_jobs')
    AND uploaded_by = public.get_my_profile_id()
  );

-- Allow site managers to upload to project-invoices bucket for assigned projects
CREATE POLICY "Site managers can upload project invoices"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'project-invoices'
    AND (storage.foldername(name))[1] IN (
      SELECT unnest(public.get_site_manager_project_ids())::text
    )
  );

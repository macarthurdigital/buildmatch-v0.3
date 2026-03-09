CREATE OR REPLACE FUNCTION public.can_upload_project_invoice(
  p_project_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.jobs j
    JOIN public.bids b ON b.job_id = j.id
    WHERE j.project_id = p_project_id
      AND b.subcontractor_id = public.get_my_profile_id()
      AND b.status = 'accepted'
  );
$$;

DROP POLICY IF EXISTS "Subcontractors can upload invoices" ON storage.objects;

CREATE POLICY "Subcontractors can upload invoices"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'project-invoices'
    AND public.can_upload_project_invoice(((storage.foldername(name))[1])::uuid)
  );


-- Trigger function: auto-copy job document assignments into the job depository as builder files
CREATE OR REPLACE FUNCTION public.sync_job_doc_to_depot()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert a matching row into job_depot_files (builder-owned)
  INSERT INTO public.job_depot_files (job_id, folder_id, name, url, file_type, uploaded_by, owner_type)
  VALUES (
    NEW.job_id,
    NULL,  -- root folder
    NEW.document_name,
    NEW.document_url,
    NEW.document_type,
    NEW.assigned_by,
    'builder'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Fire on every new document assignment
CREATE TRIGGER trg_sync_job_doc_to_depot
  AFTER INSERT ON public.job_document_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_job_doc_to_depot();

-- Also sync job attachment images: trigger on jobs when images array changes
CREATE OR REPLACE FUNCTION public.sync_job_images_to_depot()
RETURNS TRIGGER AS $$
DECLARE
  img TEXT;
  existing_urls TEXT[];
BEGIN
  -- Only proceed if images changed
  IF OLD.images IS DISTINCT FROM NEW.images AND NEW.images IS NOT NULL THEN
    -- Get existing depot file urls for this job to avoid duplicates
    SELECT ARRAY_AGG(url) INTO existing_urls
    FROM public.job_depot_files
    WHERE job_id = NEW.id AND owner_type = 'builder';
    
    existing_urls := COALESCE(existing_urls, ARRAY[]::TEXT[]);
    
    FOREACH img IN ARRAY NEW.images LOOP
      IF img IS NOT NULL AND NOT (img = ANY(existing_urls)) THEN
        INSERT INTO public.job_depot_files (job_id, folder_id, name, url, file_type, uploaded_by, owner_type)
        VALUES (
          NEW.id,
          NULL,
          'Job Attachment',
          img,
          'image',
          NEW.builder_id,
          'builder'
        );
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_sync_job_images_to_depot
  AFTER UPDATE ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_job_images_to_depot();

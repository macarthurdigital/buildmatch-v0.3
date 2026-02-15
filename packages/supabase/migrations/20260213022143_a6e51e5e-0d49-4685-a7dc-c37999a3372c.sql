
-- Sync milestone progress photos to depot under "Invoices & Payments" folder
CREATE OR REPLACE FUNCTION public.sync_milestone_photos_to_depot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_folder_id uuid;
  v_builder_id uuid;
  photo_url text;
  file_name text;
BEGIN
  -- Only fire when progress_photos changes and has content
  IF NEW.progress_photos IS NULL OR array_length(NEW.progress_photos, 1) IS NULL THEN
    RETURN NEW;
  END IF;

  -- Get builder_id from job
  SELECT j.builder_id INTO v_builder_id FROM jobs j WHERE j.id = NEW.job_id;

  -- Find or create "Invoices & Payments" folder for builder
  SELECT id INTO v_folder_id
  FROM job_depot_folders
  WHERE job_id = NEW.job_id AND owner_type = 'builder' AND name = 'Invoices & Payments' AND parent_folder_id IS NULL
  LIMIT 1;

  IF v_folder_id IS NULL THEN
    INSERT INTO job_depot_folders (job_id, name, parent_folder_id, created_by, owner_type)
    VALUES (NEW.job_id, 'Invoices & Payments', NULL, v_builder_id, 'builder')
    RETURNING id INTO v_folder_id;
  END IF;

  -- Insert any new photos not already in depot
  FOREACH photo_url IN ARRAY NEW.progress_photos LOOP
    file_name := split_part(photo_url, '/', -1);
    IF file_name = '' THEN file_name := 'milestone-photo'; END IF;

    INSERT INTO job_depot_files (job_id, folder_id, name, url, uploaded_by, owner_type)
    SELECT NEW.job_id, v_folder_id, 'Milestone: ' || NEW.title || ' - ' || file_name, photo_url, v_builder_id, 'builder'
    WHERE NOT EXISTS (
      SELECT 1 FROM job_depot_files WHERE job_id = NEW.job_id AND url = photo_url AND owner_type = 'builder'
    );
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_milestone_photos_to_depot
  AFTER UPDATE ON public.job_milestones
  FOR EACH ROW
  WHEN (NEW.progress_photos IS DISTINCT FROM OLD.progress_photos)
  EXECUTE FUNCTION public.sync_milestone_photos_to_depot();

-- Sync variation attachments to depot under "Contracts & Agreements" folder
CREATE OR REPLACE FUNCTION public.sync_variation_attachments_to_depot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_folder_id uuid;
  v_builder_id uuid;
  att_url text;
  file_name text;
BEGIN
  IF NEW.attachments IS NULL OR array_length(NEW.attachments, 1) IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT j.builder_id INTO v_builder_id FROM jobs j WHERE j.id = NEW.job_id;

  SELECT id INTO v_folder_id
  FROM job_depot_folders
  WHERE job_id = NEW.job_id AND owner_type = 'builder' AND name = 'Contracts & Agreements' AND parent_folder_id IS NULL
  LIMIT 1;

  IF v_folder_id IS NULL THEN
    INSERT INTO job_depot_folders (job_id, name, parent_folder_id, created_by, owner_type)
    VALUES (NEW.job_id, 'Contracts & Agreements', NULL, v_builder_id, 'builder')
    RETURNING id INTO v_folder_id;
  END IF;

  FOREACH att_url IN ARRAY NEW.attachments LOOP
    file_name := split_part(att_url, '/', -1);
    IF file_name = '' THEN file_name := 'variation-attachment'; END IF;

    INSERT INTO job_depot_files (job_id, folder_id, name, url, uploaded_by, owner_type)
    SELECT NEW.job_id, v_folder_id, 'Variation: ' || NEW.title || ' - ' || file_name, att_url, NEW.requested_by, 'builder'
    WHERE NOT EXISTS (
      SELECT 1 FROM job_depot_files WHERE job_id = NEW.job_id AND url = att_url AND owner_type = 'builder'
    );
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_variation_attachments_to_depot
  AFTER INSERT OR UPDATE ON public.job_variations
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_variation_attachments_to_depot();

-- Sync bid SWMS to depot under "Safety & Compliance" folder (for both builder and subcontractor)
CREATE OR REPLACE FUNCTION public.sync_bid_swms_to_depot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_folder_id uuid;
  v_builder_id uuid;
  file_name text;
  v_owner text;
BEGIN
  IF NEW.swms_url IS NULL OR NEW.swms_url = '' THEN
    RETURN NEW;
  END IF;

  -- Only sync when bid is accepted
  IF NEW.status != 'accepted' THEN
    RETURN NEW;
  END IF;

  SELECT j.builder_id INTO v_builder_id FROM jobs j WHERE j.id = NEW.job_id;
  file_name := split_part(NEW.swms_url, '/', -1);
  IF file_name = '' THEN file_name := 'swms-document'; END IF;

  -- Sync to builder depot
  SELECT id INTO v_folder_id
  FROM job_depot_folders
  WHERE job_id = NEW.job_id AND owner_type = 'builder' AND name = 'Safety & Compliance' AND parent_folder_id IS NULL
  LIMIT 1;

  IF v_folder_id IS NULL THEN
    INSERT INTO job_depot_folders (job_id, name, parent_folder_id, created_by, owner_type)
    VALUES (NEW.job_id, 'Safety & Compliance', NULL, v_builder_id, 'builder')
    RETURNING id INTO v_folder_id;
  END IF;

  INSERT INTO job_depot_files (job_id, folder_id, name, url, uploaded_by, owner_type)
  SELECT NEW.job_id, v_folder_id, 'SWMS - ' || file_name, NEW.swms_url, NEW.subcontractor_id, 'builder'
  WHERE NOT EXISTS (
    SELECT 1 FROM job_depot_files WHERE job_id = NEW.job_id AND url = NEW.swms_url AND owner_type = 'builder'
  );

  -- Sync to subcontractor depot
  v_folder_id := NULL;
  SELECT id INTO v_folder_id
  FROM job_depot_folders
  WHERE job_id = NEW.job_id AND owner_type = 'subcontractor' AND name = 'Safety & Compliance' AND parent_folder_id IS NULL
  LIMIT 1;

  IF v_folder_id IS NULL THEN
    INSERT INTO job_depot_folders (job_id, name, parent_folder_id, created_by, owner_type)
    VALUES (NEW.job_id, 'Safety & Compliance', NULL, NEW.subcontractor_id, 'subcontractor')
    RETURNING id INTO v_folder_id;
  END IF;

  INSERT INTO job_depot_files (job_id, folder_id, name, url, uploaded_by, owner_type)
  SELECT NEW.job_id, v_folder_id, 'SWMS - ' || file_name, NEW.swms_url, NEW.subcontractor_id, 'subcontractor'
  WHERE NOT EXISTS (
    SELECT 1 FROM job_depot_files WHERE job_id = NEW.job_id AND url = NEW.swms_url AND owner_type = 'subcontractor'
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_bid_swms_to_depot
  AFTER UPDATE ON public.bids
  FOR EACH ROW
  WHEN (NEW.status = 'accepted' AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.swms_url IS DISTINCT FROM NEW.swms_url))
  EXECUTE FUNCTION public.sync_bid_swms_to_depot();

-- Also update existing job_images trigger to sync to subcontractor depot too
CREATE OR REPLACE FUNCTION public.sync_job_images_to_depot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_folder_id uuid;
  img_url text;
  file_name text;
  v_sub_id uuid;
BEGIN
  IF NEW.images IS NULL OR array_length(NEW.images, 1) IS NULL THEN
    RETURN NEW;
  END IF;

  -- Builder depot: Plans & Drawings
  SELECT id INTO v_folder_id
  FROM job_depot_folders
  WHERE job_id = NEW.id AND owner_type = 'builder' AND name = 'Plans & Drawings' AND parent_folder_id IS NULL
  LIMIT 1;

  IF v_folder_id IS NULL THEN
    INSERT INTO job_depot_folders (job_id, name, parent_folder_id, created_by, owner_type)
    VALUES (NEW.id, 'Plans & Drawings', NULL, NEW.builder_id, 'builder')
    RETURNING id INTO v_folder_id;
  END IF;

  FOREACH img_url IN ARRAY NEW.images LOOP
    file_name := split_part(img_url, '/', -1);
    IF file_name = '' THEN file_name := 'job-image'; END IF;

    INSERT INTO job_depot_files (job_id, folder_id, name, url, uploaded_by, owner_type)
    SELECT NEW.id, v_folder_id, file_name, img_url, NEW.builder_id, 'builder'
    WHERE NOT EXISTS (
      SELECT 1 FROM job_depot_files WHERE job_id = NEW.id AND url = img_url AND owner_type = 'builder'
    );
  END LOOP;

  -- Subcontractor depot: Plans & Drawings (if there's an accepted bid)
  SELECT b.subcontractor_id INTO v_sub_id
  FROM bids b WHERE b.job_id = NEW.id AND b.status = 'accepted' LIMIT 1;

  IF v_sub_id IS NOT NULL THEN
    v_folder_id := NULL;
    SELECT id INTO v_folder_id
    FROM job_depot_folders
    WHERE job_id = NEW.id AND owner_type = 'subcontractor' AND name = 'Plans & Drawings' AND parent_folder_id IS NULL
    LIMIT 1;

    IF v_folder_id IS NULL THEN
      INSERT INTO job_depot_folders (job_id, name, parent_folder_id, created_by, owner_type)
      VALUES (NEW.id, 'Plans & Drawings', NULL, v_sub_id, 'subcontractor')
      RETURNING id INTO v_folder_id;
    END IF;

    FOREACH img_url IN ARRAY NEW.images LOOP
      file_name := split_part(img_url, '/', -1);
      IF file_name = '' THEN file_name := 'job-image'; END IF;

      INSERT INTO job_depot_files (job_id, folder_id, name, url, uploaded_by, owner_type)
      SELECT NEW.id, v_folder_id, file_name, img_url, v_sub_id, 'subcontractor'
      WHERE NOT EXISTS (
        SELECT 1 FROM job_depot_files WHERE job_id = NEW.id AND url = img_url AND owner_type = 'subcontractor'
      );
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

-- Update job_doc_assignments trigger to also sync to subcontractor depot
CREATE OR REPLACE FUNCTION public.sync_job_doc_to_depot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_folder_id uuid;
  v_builder_id uuid;
  v_sub_id uuid;
  v_folder_name text;
BEGIN
  SELECT j.builder_id INTO v_builder_id FROM jobs j WHERE j.id = NEW.job_id;

  -- Determine folder based on document_type
  CASE NEW.document_type
    WHEN 'plan' THEN v_folder_name := 'Plans & Drawings';
    WHEN 'schedule' THEN v_folder_name := 'Plans & Drawings';
    WHEN 'contract' THEN v_folder_name := 'Contracts & Agreements';
    ELSE v_folder_name := 'Plans & Drawings';
  END CASE;

  -- Builder depot
  SELECT id INTO v_folder_id
  FROM job_depot_folders
  WHERE job_id = NEW.job_id AND owner_type = 'builder' AND name = v_folder_name AND parent_folder_id IS NULL
  LIMIT 1;

  IF v_folder_id IS NULL THEN
    INSERT INTO job_depot_folders (job_id, name, parent_folder_id, created_by, owner_type)
    VALUES (NEW.job_id, v_folder_name, NULL, v_builder_id, 'builder')
    RETURNING id INTO v_folder_id;
  END IF;

  INSERT INTO job_depot_files (job_id, folder_id, name, url, uploaded_by, owner_type)
  SELECT NEW.job_id, v_folder_id, NEW.document_name, NEW.document_url, NEW.assigned_by, 'builder'
  WHERE NOT EXISTS (
    SELECT 1 FROM job_depot_files WHERE job_id = NEW.job_id AND url = NEW.document_url AND owner_type = 'builder'
  );

  -- Subcontractor depot (if accepted bid exists)
  SELECT b.subcontractor_id INTO v_sub_id
  FROM bids b WHERE b.job_id = NEW.job_id AND b.status = 'accepted' LIMIT 1;

  IF v_sub_id IS NOT NULL THEN
    v_folder_id := NULL;
    SELECT id INTO v_folder_id
    FROM job_depot_folders
    WHERE job_id = NEW.job_id AND owner_type = 'subcontractor' AND name = v_folder_name AND parent_folder_id IS NULL
    LIMIT 1;

    IF v_folder_id IS NULL THEN
      INSERT INTO job_depot_folders (job_id, name, parent_folder_id, created_by, owner_type)
      VALUES (NEW.job_id, v_folder_name, NULL, v_sub_id, 'subcontractor')
      RETURNING id INTO v_folder_id;
    END IF;

    INSERT INTO job_depot_files (job_id, folder_id, name, url, uploaded_by, owner_type)
    SELECT NEW.job_id, v_folder_id, NEW.document_name, NEW.document_url, NEW.assigned_by, 'subcontractor'
    WHERE NOT EXISTS (
      SELECT 1 FROM job_depot_files WHERE job_id = NEW.job_id AND url = NEW.document_url AND owner_type = 'subcontractor'
    );
  END IF;

  RETURN NEW;
END;
$$;

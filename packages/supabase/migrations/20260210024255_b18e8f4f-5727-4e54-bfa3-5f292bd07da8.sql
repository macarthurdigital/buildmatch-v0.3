
-- Create a trigger function that auto-creates a project_invoice when a milestone is paid
CREATE OR REPLACE FUNCTION public.auto_create_project_invoice_on_milestone_paid()
RETURNS TRIGGER AS $$
DECLARE
  v_job RECORD;
  v_sub RECORD;
  v_existing_count INT;
BEGIN
  -- Only fire when status changes to 'paid'
  IF NEW.status = 'paid' AND (OLD.status IS NULL OR OLD.status <> 'paid') THEN
    -- Get job details including project_id
    SELECT j.id, j.title, j.project_id, j.builder_id
    INTO v_job
    FROM public.jobs j
    WHERE j.id = NEW.job_id;

    -- Only proceed if job is linked to a project
    IF v_job.project_id IS NOT NULL THEN
      -- Check if a project_invoice already exists for this milestone (prevent duplicates)
      SELECT COUNT(*) INTO v_existing_count
      FROM public.project_invoices
      WHERE job_id = NEW.job_id
        AND description = ('Milestone: ' || NEW.title);

      IF v_existing_count = 0 THEN
        -- Find accepted subcontractor for this job
        SELECT b.subcontractor_id
        INTO v_sub
        FROM public.bids b
        WHERE b.job_id = NEW.job_id AND b.status = 'accepted'
        LIMIT 1;

        INSERT INTO public.project_invoices (
          project_id,
          job_id,
          uploaded_by,
          subcontractor_id,
          description,
          amount,
          invoice_date,
          invoice_number,
          file_url,
          file_name
        ) VALUES (
          v_job.project_id,
          NEW.job_id,
          v_job.builder_id,
          v_sub.subcontractor_id,
          'Milestone: ' || NEW.title,
          NEW.amount,
          CURRENT_DATE,
          'MS-' || LEFT(NEW.id::text, 8),
          'auto-generated',
          'Milestone payment - ' || NEW.title
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create the trigger
DROP TRIGGER IF EXISTS trg_auto_project_invoice_on_milestone_paid ON public.job_milestones;
CREATE TRIGGER trg_auto_project_invoice_on_milestone_paid
  AFTER UPDATE ON public.job_milestones
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_create_project_invoice_on_milestone_paid();


-- Trigger: when a job is marked 'completed', auto-create project_invoices 
-- for all paid milestones that don't already have entries,
-- or create a single entry from the accepted bid if no milestones exist.
CREATE OR REPLACE FUNCTION public.auto_sync_completed_job_invoices()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_project_id UUID;
  v_builder_id UUID;
  v_sub_id UUID;
  v_bid_amount NUMERIC;
  v_milestone RECORD;
  v_existing INT;
  v_milestone_count INT;
BEGIN
  -- Only fire when status changes to 'completed'
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status <> 'completed') THEN
    v_project_id := NEW.project_id;
    
    -- Only proceed if job is linked to a project
    IF v_project_id IS NOT NULL THEN
      v_builder_id := NEW.builder_id;
      
      -- Find accepted subcontractor
      SELECT b.subcontractor_id, b.amount
      INTO v_sub_id, v_bid_amount
      FROM bids b
      WHERE b.job_id = NEW.id AND b.status = 'accepted'
      LIMIT 1;
      
      -- Count paid milestones
      SELECT COUNT(*) INTO v_milestone_count
      FROM job_milestones
      WHERE job_id = NEW.id AND status = 'paid';
      
      IF v_milestone_count > 0 THEN
        -- Create project_invoices for each paid milestone that doesn't have one
        FOR v_milestone IN
          SELECT m.id, m.title, m.amount
          FROM job_milestones m
          WHERE m.job_id = NEW.id AND m.status = 'paid'
        LOOP
          SELECT COUNT(*) INTO v_existing
          FROM project_invoices
          WHERE job_id = NEW.id
            AND description = ('Milestone: ' || v_milestone.title);
          
          IF v_existing = 0 THEN
            INSERT INTO project_invoices (
              project_id, job_id, uploaded_by, subcontractor_id,
              description, amount, invoice_date, invoice_number,
              file_url, file_name
            ) VALUES (
              v_project_id, NEW.id, v_builder_id, v_sub_id,
              'Milestone: ' || v_milestone.title,
              v_milestone.amount, CURRENT_DATE,
              'MS-' || LEFT(v_milestone.id::text, 8),
              'auto-generated', 'Milestone payment - ' || v_milestone.title
            );
          END IF;
        END LOOP;
      ELSIF v_bid_amount IS NOT NULL THEN
        -- No milestones — create a single invoice from the accepted bid
        SELECT COUNT(*) INTO v_existing
        FROM project_invoices
        WHERE job_id = NEW.id
          AND description = ('Job completed: ' || NEW.title);
        
        IF v_existing = 0 THEN
          INSERT INTO project_invoices (
            project_id, job_id, uploaded_by, subcontractor_id,
            description, amount, invoice_date, invoice_number,
            file_url, file_name
          ) VALUES (
            v_project_id, NEW.id, v_builder_id, v_sub_id,
            'Job completed: ' || NEW.title,
            v_bid_amount, CURRENT_DATE,
            'JOB-' || LEFT(NEW.id::text, 8),
            'auto-generated', 'Job completion - ' || NEW.title
          );
        END IF;
      END IF;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Attach trigger to jobs table
DROP TRIGGER IF EXISTS trg_auto_sync_invoices_on_job_completed ON public.jobs;
CREATE TRIGGER trg_auto_sync_invoices_on_job_completed
  AFTER UPDATE ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_sync_completed_job_invoices();

-- Backfill: create project_invoices for all existing completed jobs that are missing them
-- First: paid milestones without matching project_invoices
INSERT INTO project_invoices (project_id, job_id, uploaded_by, subcontractor_id, description, amount, invoice_date, invoice_number, file_url, file_name)
SELECT 
  j.project_id,
  j.id,
  j.builder_id,
  b.subcontractor_id,
  'Milestone: ' || m.title,
  m.amount,
  COALESCE(m.paid_at::date, CURRENT_DATE),
  'MS-' || LEFT(m.id::text, 8),
  'auto-generated',
  'Milestone payment - ' || m.title
FROM jobs j
JOIN job_milestones m ON m.job_id = j.id AND m.status = 'paid'
LEFT JOIN bids b ON b.job_id = j.id AND b.status = 'accepted'
WHERE j.project_id IS NOT NULL
  AND j.status = 'completed'
  AND NOT EXISTS (
    SELECT 1 FROM project_invoices pi
    WHERE pi.job_id = j.id AND pi.description = ('Milestone: ' || m.title)
  );

-- Second: completed jobs with no milestones but with accepted bids
INSERT INTO project_invoices (project_id, job_id, uploaded_by, subcontractor_id, description, amount, invoice_date, invoice_number, file_url, file_name)
SELECT 
  j.project_id,
  j.id,
  j.builder_id,
  b.subcontractor_id,
  'Job completed: ' || j.title,
  b.amount,
  COALESCE(j.end_date, CURRENT_DATE),
  'JOB-' || LEFT(j.id::text, 8),
  'auto-generated',
  'Job completion - ' || j.title
FROM jobs j
JOIN bids b ON b.job_id = j.id AND b.status = 'accepted'
WHERE j.project_id IS NOT NULL
  AND j.status = 'completed'
  AND NOT EXISTS (SELECT 1 FROM job_milestones m WHERE m.job_id = j.id AND m.status = 'paid')
  AND NOT EXISTS (
    SELECT 1 FROM project_invoices pi
    WHERE pi.job_id = j.id AND pi.description = ('Job completed: ' || j.title)
  );

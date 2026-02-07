-- Fix: jobs.end_date is type date; trigger was assigning text (::date::text).
-- Replace the trigger function to assign date type.

CREATE OR REPLACE FUNCTION public.sync_job_status_on_completion_approval()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'approved' AND (OLD.status IS DISTINCT FROM 'approved') THEN
    UPDATE public.jobs
    SET status = 'completed',
        end_date = COALESCE(NEW.approved_at::date, NOW()::date),
        updated_at = NOW()
    WHERE id = NEW.job_id
      AND status = 'in_progress';

    RAISE LOG 'Job % auto-completed via completion request approval', NEW.job_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

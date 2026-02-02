-- Create a trigger to automatically sync job status when completion request is approved
-- This ensures the job status stays consistent even if the client-side update fails

CREATE OR REPLACE FUNCTION public.sync_job_status_on_completion_approval()
RETURNS TRIGGER AS $$
BEGIN
  -- When a job_completion_request is approved, automatically update the job to completed
  IF NEW.status = 'approved' AND (OLD.status IS DISTINCT FROM 'approved') THEN
    UPDATE public.jobs
    SET status = 'completed',
        end_date = COALESCE(NEW.approved_at::date::text, NOW()::date::text),
        updated_at = NOW()
    WHERE id = NEW.job_id
      AND status = 'in_progress';  -- Only update if still in_progress (safety check)
    
    -- Log for audit purposes
    RAISE LOG 'Job % auto-completed via completion request approval', NEW.job_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create the trigger
DROP TRIGGER IF EXISTS trigger_sync_job_status_on_completion_approval ON public.job_completion_requests;

CREATE TRIGGER trigger_sync_job_status_on_completion_approval
  AFTER UPDATE ON public.job_completion_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_job_status_on_completion_approval();
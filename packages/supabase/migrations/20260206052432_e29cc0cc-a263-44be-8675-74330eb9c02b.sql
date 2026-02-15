CREATE OR REPLACE FUNCTION public.sync_job_status_on_completion_approval()
RETURNS TRIGGER AS $$
DECLARE
  v_start_date date;
  v_end_date date;
BEGIN
  IF NEW.status = 'approved' AND (OLD.status IS DISTINCT FROM 'approved') THEN
    SELECT start_date INTO v_start_date FROM public.jobs WHERE id = NEW.job_id;
    v_end_date := GREATEST(COALESCE(v_start_date, CURRENT_DATE), CURRENT_DATE);
    
    UPDATE public.jobs
    SET status = 'completed',
        end_date = v_end_date,
        updated_at = NOW()
    WHERE id = NEW.job_id
      AND status = 'in_progress';
    
    RAISE LOG 'Job % auto-completed via completion request approval', NEW.job_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
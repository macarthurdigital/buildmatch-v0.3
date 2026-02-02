-- Security: set search_path on the trigger function
CREATE OR REPLACE FUNCTION public.set_job_completion_requests_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

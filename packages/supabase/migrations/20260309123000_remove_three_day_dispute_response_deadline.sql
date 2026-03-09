CREATE OR REPLACE FUNCTION public.calculate_dispute_response_deadline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Use a single 5-day response window for all dispute types.
  IF NEW.response_deadline IS NULL THEN
    NEW.response_deadline := NEW.created_at + interval '5 days';
  END IF;

  RETURN NEW;
END;
$$;

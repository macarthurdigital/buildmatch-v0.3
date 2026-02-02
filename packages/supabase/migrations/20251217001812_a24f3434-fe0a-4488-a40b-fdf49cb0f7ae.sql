-- Create a secure payment processing function
-- This validates job ownership, accepted bid existence, and updates status atomically
CREATE OR REPLACE FUNCTION public.process_job_payment(
  _job_id uuid,
  _expected_amount numeric
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _builder_profile_id uuid;
  _job_record RECORD;
  _accepted_bid RECORD;
BEGIN
  -- Input validation
  IF _job_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Job ID is required');
  END IF;
  
  IF _expected_amount IS NULL OR _expected_amount <= 0 THEN
    RETURN json_build_object('success', false, 'error', 'Valid payment amount is required');
  END IF;

  -- Get the current user's builder profile ID
  SELECT id INTO _builder_profile_id
  FROM profiles
  WHERE user_id = auth.uid() AND role = 'builder';
  
  IF _builder_profile_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'User is not a builder');
  END IF;

  -- Get the job and verify ownership
  SELECT * INTO _job_record
  FROM jobs
  WHERE id = _job_id AND builder_id = _builder_profile_id;
  
  IF _job_record IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Job not found or not owned by user');
  END IF;
  
  -- Check job is in valid state for payment (should be open with accepted bid)
  IF _job_record.status != 'open' THEN
    RETURN json_build_object('success', false, 'error', 'Job is not in a payable state');
  END IF;

  -- Verify there is an accepted bid for this job
  SELECT * INTO _accepted_bid
  FROM bids
  WHERE job_id = _job_id AND status = 'accepted'
  LIMIT 1;
  
  IF _accepted_bid IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'No accepted bid found for this job');
  END IF;
  
  -- Verify the payment amount matches the accepted bid amount
  IF _accepted_bid.amount != _expected_amount THEN
    RETURN json_build_object('success', false, 'error', 'Payment amount does not match bid amount');
  END IF;

  -- All checks passed - update job status to in_progress
  UPDATE jobs
  SET status = 'in_progress', updated_at = now()
  WHERE id = _job_id;

  RETURN json_build_object(
    'success', true, 
    'job_id', _job_id,
    'amount', _expected_amount,
    'job_title', _job_record.title
  );
END;
$$;
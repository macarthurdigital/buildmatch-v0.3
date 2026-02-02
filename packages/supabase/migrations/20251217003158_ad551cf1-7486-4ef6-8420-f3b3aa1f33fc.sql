-- Create atomic bid acceptance function to prevent race conditions
-- This function ensures only one bid can be accepted per job using a transaction

CREATE OR REPLACE FUNCTION public.accept_bid(_bid_id uuid, _job_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _builder_profile_id uuid;
  _job_record RECORD;
  _bid_record RECORD;
  _existing_accepted_bid RECORD;
BEGIN
  -- Input validation
  IF _bid_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Bid ID is required');
  END IF;
  
  IF _job_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Job ID is required');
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
  WHERE id = _job_id AND builder_id = _builder_profile_id
  FOR UPDATE; -- Lock the row to prevent concurrent modifications
  
  IF _job_record IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Job not found or not owned by user');
  END IF;
  
  -- Check job is still open
  IF _job_record.status != 'open' THEN
    RETURN json_build_object('success', false, 'error', 'Job is no longer accepting bids');
  END IF;

  -- Check if there's already an accepted bid for this job
  SELECT * INTO _existing_accepted_bid
  FROM bids
  WHERE job_id = _job_id AND status = 'accepted'
  LIMIT 1;
  
  IF _existing_accepted_bid IS NOT NULL THEN
    RETURN json_build_object('success', false, 'error', 'A bid has already been accepted for this job');
  END IF;

  -- Get the bid and verify it belongs to this job
  SELECT * INTO _bid_record
  FROM bids
  WHERE id = _bid_id AND job_id = _job_id AND status = 'pending'
  FOR UPDATE; -- Lock the bid row
  
  IF _bid_record IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Bid not found or no longer pending');
  END IF;

  -- All checks passed - accept the bid atomically
  -- 1. Update the accepted bid
  UPDATE bids
  SET status = 'accepted', updated_at = now()
  WHERE id = _bid_id;

  -- 2. Reject all other pending bids
  UPDATE bids
  SET status = 'rejected', updated_at = now()
  WHERE job_id = _job_id AND id != _bid_id AND status = 'pending';

  -- 3. Update job status
  UPDATE jobs
  SET status = 'in_progress', updated_at = now()
  WHERE id = _job_id;

  RETURN json_build_object(
    'success', true, 
    'bid_id', _bid_id,
    'job_id', _job_id,
    'amount', _bid_record.amount
  );
END;
$$;

-- Add partial unique index to ensure only one accepted bid per job
-- This is a database-level constraint as a safety net
CREATE UNIQUE INDEX IF NOT EXISTS idx_bids_one_accepted_per_job 
ON bids (job_id) 
WHERE status = 'accepted';
-- Update default reward amount to $150
ALTER TABLE public.referrals ALTER COLUMN reward_amount SET DEFAULT 150;

-- Add a function to link referrals when a user signs up with a referral code
CREATE OR REPLACE FUNCTION public.process_referral_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referral_record RECORD;
  v_referrer_profile_id uuid;
BEGIN
  -- Only process if referred_by is set
  IF NEW.referred_by IS NOT NULL AND NEW.referred_by != '' THEN
    -- Find the referral code entry (get the referrer who owns this code)
    SELECT DISTINCT referrer_id INTO v_referrer_profile_id
    FROM referrals
    WHERE referral_code = NEW.referred_by
    LIMIT 1;
    
    IF v_referrer_profile_id IS NOT NULL THEN
      -- Create a new referral record linking the referrer to this new user
      INSERT INTO referrals (
        referrer_id,
        referee_id,
        referee_email,
        referral_code,
        status,
        reward_amount
      ) VALUES (
        v_referrer_profile_id,
        NEW.id,
        NEW.email,
        NEW.referred_by,
        'signed_up',
        150
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to process referrals on profile creation
DROP TRIGGER IF EXISTS on_profile_created_process_referral ON public.profiles;
CREATE TRIGGER on_profile_created_process_referral
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.process_referral_signup();

-- Add function to complete referral when a job is completed
CREATE OR REPLACE FUNCTION public.complete_referral_on_job_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_referral_record RECORD;
BEGIN
  -- Only process when job status changes to 'completed'
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    -- Get the builder's profile_id
    v_profile_id := NEW.builder_id;
    
    -- Check if this builder was referred and hasn't completed a job yet
    UPDATE referrals
    SET 
      status = 'completed',
      completed_at = NOW()
    WHERE referee_id = v_profile_id
      AND status = 'signed_up'
      AND completed_at IS NULL;
    
    -- Also check for subcontractor completing their first job
    -- Get the accepted subcontractor's profile_id for this job
    FOR v_referral_record IN 
      SELECT b.subcontractor_id 
      FROM bids b 
      WHERE b.job_id = NEW.id AND b.status = 'accepted'
    LOOP
      UPDATE referrals
      SET 
        status = 'completed',
        completed_at = NOW()
      WHERE referee_id = v_referral_record.subcontractor_id
        AND status = 'signed_up'
        AND completed_at IS NULL;
    END LOOP;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for job completion
DROP TRIGGER IF EXISTS on_job_completed_process_referral ON public.jobs;
CREATE TRIGGER on_job_completed_process_referral
  AFTER UPDATE ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.complete_referral_on_job_completion();
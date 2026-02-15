-- Add dispute resolution fields to job_issues table
ALTER TABLE public.job_issues
  ADD COLUMN IF NOT EXISTS milestone_id uuid REFERENCES public.job_milestones(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dispute_type text DEFAULT 'fixed' CHECK (dispute_type IN ('fixed', 'hourly')),
  ADD COLUMN IF NOT EXISTS response_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS responded_at timestamptz,
  ADD COLUMN IF NOT EXISTS response_type text CHECK (response_type IN ('accepted', 'declined', 'no_response')),
  ADD COLUMN IF NOT EXISTS response_notes text,
  ADD COLUMN IF NOT EXISTS mediation_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS mediation_recommendation text,
  ADD COLUMN IF NOT EXISTS mediation_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS arbitration_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS arbitration_fee_paid boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS arbitration_decision text,
  ADD COLUMN IF NOT EXISTS arbitration_completed_at timestamptz;

-- Create index for efficient lookups
CREATE INDEX IF NOT EXISTS idx_job_issues_milestone_id ON public.job_issues(milestone_id);
CREATE INDEX IF NOT EXISTS idx_job_issues_reported_party_id ON public.job_issues(reported_party_id);
CREATE INDEX IF NOT EXISTS idx_job_issues_response_deadline ON public.job_issues(response_deadline) WHERE status = 'open' AND response_deadline IS NOT NULL;

-- Update RLS policies to allow reported party to respond
CREATE POLICY "Reported party can update their response" ON public.job_issues
  FOR UPDATE
  TO authenticated
  USING (
    reported_party_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  )
  WITH CHECK (
    reported_party_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  );

-- Allow all participants to view disputes on their jobs
CREATE POLICY "Job participants can view disputes" ON public.job_issues
  FOR SELECT
  TO authenticated
  USING (
    reporter_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR reported_party_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    OR job_id IN (
      SELECT id FROM jobs WHERE builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
    )
    OR job_id IN (
      SELECT job_id FROM bids WHERE subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()) AND status = 'accepted'
    )
  );

-- Function to calculate response deadline based on dispute type
CREATE OR REPLACE FUNCTION public.calculate_dispute_response_deadline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Set response deadline: 5 days for fixed-price, 3 days for hourly
  IF NEW.response_deadline IS NULL THEN
    IF NEW.dispute_type = 'hourly' THEN
      NEW.response_deadline := NEW.created_at + interval '3 days';
    ELSE
      NEW.response_deadline := NEW.created_at + interval '5 days';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger for auto-calculating deadline
DROP TRIGGER IF EXISTS set_dispute_response_deadline ON public.job_issues;
CREATE TRIGGER set_dispute_response_deadline
  BEFORE INSERT ON public.job_issues
  FOR EACH ROW
  EXECUTE FUNCTION public.calculate_dispute_response_deadline();
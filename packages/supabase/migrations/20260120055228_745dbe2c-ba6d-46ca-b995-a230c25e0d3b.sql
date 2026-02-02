-- Create job_issues table for tracking disputes, no-shows, reports, and cancellations
CREATE TABLE public.job_issues (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES public.profiles(id),
  reported_party_id UUID REFERENCES public.profiles(id),
  issue_type TEXT NOT NULL CHECK (issue_type IN ('no_show', 'dispute', 'cancellation', 'quality', 'payment', 'communication', 'safety', 'other')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved', 'escalated', 'closed')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence_urls TEXT[] DEFAULT ARRAY[]::TEXT[],
  resolution TEXT,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolved_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.job_issues ENABLE ROW LEVEL SECURITY;

-- Policies: Users can view issues they reported or are reported against, or if they're the job owner
CREATE POLICY "Users can view their own issues"
ON public.job_issues
FOR SELECT
USING (
  auth.uid() IN (
    SELECT user_id FROM profiles WHERE id = reporter_id
    UNION
    SELECT user_id FROM profiles WHERE id = reported_party_id
    UNION
    SELECT user_id FROM profiles WHERE id = (SELECT builder_id FROM jobs WHERE id = job_id)
    UNION
    SELECT p.user_id FROM profiles p
    JOIN bids b ON b.subcontractor_id = p.id
    WHERE b.job_id = job_issues.job_id AND b.status = 'accepted'
  )
);

-- Users can create issues for jobs they're involved in
CREATE POLICY "Users can create issues for their jobs"
ON public.job_issues
FOR INSERT
WITH CHECK (
  auth.uid() = (SELECT user_id FROM profiles WHERE id = reporter_id)
  AND (
    -- Is the builder
    auth.uid() = (SELECT user_id FROM profiles WHERE id = (SELECT builder_id FROM jobs WHERE id = job_id))
    OR
    -- Is the accepted subcontractor
    auth.uid() IN (
      SELECT p.user_id FROM profiles p
      JOIN bids b ON b.subcontractor_id = p.id
      WHERE b.job_id = job_issues.job_id AND b.status = 'accepted'
    )
  )
);

-- Users can update their own issues (e.g., add evidence)
CREATE POLICY "Users can update their own issues"
ON public.job_issues
FOR UPDATE
USING (auth.uid() = (SELECT user_id FROM profiles WHERE id = reporter_id));

-- Add updated_at trigger
CREATE TRIGGER update_job_issues_updated_at
BEFORE UPDATE ON public.job_issues
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for faster lookups
CREATE INDEX idx_job_issues_job_id ON public.job_issues(job_id);
CREATE INDEX idx_job_issues_reporter_id ON public.job_issues(reporter_id);
CREATE INDEX idx_job_issues_status ON public.job_issues(status);
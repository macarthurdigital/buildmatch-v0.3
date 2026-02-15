-- Add column for subcontractor's response evidence URLs
ALTER TABLE public.job_issues
ADD COLUMN IF NOT EXISTS response_evidence_urls text[] DEFAULT '{}';

-- Add comment for clarity
COMMENT ON COLUMN public.job_issues.evidence_urls IS 'Evidence/documents uploaded by the reporter (builder) when filing the dispute';
COMMENT ON COLUMN public.job_issues.response_evidence_urls IS 'Evidence/documents uploaded by the reported party (subcontractor) when responding to the dispute';
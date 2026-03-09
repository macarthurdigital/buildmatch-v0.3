-- Add proposal and acceptance tracking columns used by the dispute workflow.
ALTER TABLE job_issues ADD COLUMN IF NOT EXISTS proposed_amount numeric;
ALTER TABLE job_issues ADD COLUMN IF NOT EXISTS proposed_amount_reason text;
ALTER TABLE job_issues ADD COLUMN IF NOT EXISTS proposed_at timestamptz;
ALTER TABLE job_issues ADD COLUMN IF NOT EXISTS builder_accepted_proposal boolean;
ALTER TABLE job_issues ADD COLUMN IF NOT EXISTS builder_accepted_at timestamptz;
ALTER TABLE job_issues ADD COLUMN IF NOT EXISTS subcontractor_accepted_proposal boolean;
ALTER TABLE job_issues ADD COLUMN IF NOT EXISTS subcontractor_accepted_at timestamptz;

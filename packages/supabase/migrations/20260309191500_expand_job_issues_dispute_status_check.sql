-- Allow the dispute workflow to persist counter-response and mediation states.
ALTER TABLE job_issues
  DROP CONSTRAINT IF EXISTS job_issues_status_check;

ALTER TABLE job_issues
  ADD CONSTRAINT job_issues_status_check
  CHECK (
    status IN (
      'open',
      'under_review',
      'awaiting_counter_response',
      'in_mediation',
      'in_arbitration',
      'resolved',
      'escalated',
      'closed'
    )
  );

-- Allow subcontractors to insert milestones on jobs where they have an accepted bid
-- This is needed when a subcontractor creates a variation with "create new milestone" toggle
CREATE POLICY "Subcontractors can insert milestones via variations"
ON public.job_milestones
FOR INSERT
WITH CHECK (
  job_id IN (
    SELECT bids.job_id
    FROM bids
    WHERE bids.subcontractor_id IN (
      SELECT profiles.id
      FROM profiles
      WHERE profiles.user_id = auth.uid()
    )
    AND bids.status = 'accepted'::bid_status
  )
);
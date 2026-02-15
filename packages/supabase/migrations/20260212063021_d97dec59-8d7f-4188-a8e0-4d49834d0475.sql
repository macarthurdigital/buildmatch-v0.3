-- Allow builders to view subcontractor profiles for subcontractors who have bid on their jobs
CREATE POLICY "Builders can view subcontractor profiles for their job bids"
ON public.subcontractor_profiles
FOR SELECT
USING (
  profile_id IN (
    SELECT b.subcontractor_id
    FROM bids b
    JOIN jobs j ON j.id = b.job_id
    WHERE j.builder_id = get_my_profile_id()
  )
);
-- Drop the existing policy
DROP POLICY IF EXISTS "Builders can insert jobs" ON public.jobs;

-- Create updated policy that allows both builders AND dual access users to insert jobs
CREATE POLICY "Builders can insert jobs"
ON public.jobs
FOR INSERT
WITH CHECK (
  builder_id IN (
    SELECT profiles.id
    FROM profiles
    WHERE profiles.user_id = auth.uid()
      AND (
        profiles.role = 'builder'::user_role
        OR profiles.id IN (SELECT profile_id FROM dual_access_users)
      )
  )
);
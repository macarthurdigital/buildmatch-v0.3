-- Enforce subscription/trial/overdue/reviews when inserting jobs.
-- Reuses builder_can_post_job(); fixes INSERT policy to use profile id (not auth.uid()).

DROP POLICY IF EXISTS "Builders insert jobs" ON public.jobs;
DROP POLICY IF EXISTS "Builders can insert jobs" ON public.jobs;

CREATE POLICY "Builders can insert jobs when allowed by subscription"
ON public.jobs
FOR INSERT
TO anon, authenticated
WITH CHECK (
  builder_id IN (
    SELECT id FROM profiles
    WHERE user_id = auth.uid()
      AND (role = 'builder' OR id IN (SELECT profile_id FROM dual_access_users))
  )
  AND public.builder_can_post_job(builder_id)
);

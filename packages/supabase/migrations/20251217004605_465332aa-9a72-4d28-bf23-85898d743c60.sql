-- Replace profiles SELECT policy to avoid recursion by using SECURITY DEFINER helper functions

-- Helper returns connected profile ids without triggering RLS on dependent tables
CREATE OR REPLACE FUNCTION public.get_connected_profile_ids()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  WITH me AS (
    SELECT public.get_my_profile_id() AS pid
  )
  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT x.profile_id
      FROM (
        -- subcontractors who bid on my jobs (I'm a builder)
        SELECT b.subcontractor_id AS profile_id
        FROM bids b
        JOIN jobs j ON b.job_id = j.id
        CROSS JOIN me
        WHERE j.builder_id = me.pid

        UNION

        -- builders whose jobs I've bid on (I'm a subcontractor)
        SELECT j.builder_id AS profile_id
        FROM jobs j
        JOIN bids b ON b.job_id = j.id
        CROSS JOIN me
        WHERE b.subcontractor_id = me.pid

        UNION

        -- my preferred contacts
        SELECT pc.subcontractor_id AS profile_id
        FROM preferred_contacts pc
        CROSS JOIN me
        WHERE pc.builder_id = me.pid
      ) x
    ),
    '{}'::uuid[]
  );
$$;

-- Replace policy
DROP POLICY IF EXISTS "Users can view profiles" ON public.profiles;

CREATE POLICY "Users can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  CASE
    WHEN user_id = auth.uid() THEN true
    ELSE id = ANY(public.get_connected_profile_ids())
  END
);
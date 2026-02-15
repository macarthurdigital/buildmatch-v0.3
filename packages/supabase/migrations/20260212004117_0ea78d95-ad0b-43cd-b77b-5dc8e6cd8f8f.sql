
-- Allow company owners/admins to view profiles of their company members
CREATE POLICY "Company members can view fellow member profiles"
ON public.profiles
FOR SELECT
USING (
  id IN (
    SELECT bcm.profile_id
    FROM builder_company_memberships bcm
    WHERE bcm.company_id IN (
      SELECT bcm2.company_id
      FROM builder_company_memberships bcm2
      WHERE bcm2.profile_id = get_my_profile_id()
        AND bcm2.status = 'active'
    )
  )
);

-- Fix infinite recursion in RLS for builder_company_memberships by avoiding self-referential queries

-- 1) Create a SECURITY DEFINER helper that checks membership without triggering RLS recursion
CREATE OR REPLACE FUNCTION public.is_builder_company_member(_company_id uuid, _profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.builder_company_memberships m
    WHERE m.company_id = _company_id
      AND m.profile_id = _profile_id
      AND m.status = ANY (ARRAY['active'::public.builder_company_membership_status, 'pending'::public.builder_company_membership_status])
  );
$$;

-- 2) Replace the recursive SELECT policy on builder_company_memberships
DROP POLICY IF EXISTS "Members can view company memberships" ON public.builder_company_memberships;

CREATE POLICY "Members can view company memberships"
ON public.builder_company_memberships
FOR SELECT
TO authenticated
USING (
  public.is_builder_company_member(builder_company_memberships.company_id, public.get_my_profile_id())
);

-- 3) (Optional hardening) Ensure the UPDATE policy doesn't indirectly recurse via any helper.
-- Keeping existing policy intact; no change unless it's also recursive.

-- Add RLS policy so subs invited via tender_invites can view the tender
CREATE OR REPLACE FUNCTION public.is_tender_invited(p_tender_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tender_invites
    WHERE tender_id = p_tender_id
      AND subcontractor_id = public.get_my_profile_id()
  );
$$;

CREATE POLICY "Directly invited subs can view tenders"
ON public.tenders
FOR SELECT
USING (public.is_tender_invited(id));

-- Also allow invited subs to view via tender_invites their own rows
-- and allow them to submit responses
CREATE POLICY "Invited subs can respond to tenders"
ON public.tender_responses
FOR INSERT
WITH CHECK (
  subcontractor_id = public.get_my_profile_id()
  AND (
    public.is_tender_invited(tender_id)
    OR EXISTS (
      SELECT 1
      FROM shareable_invite_claims sic
      JOIN shareable_invites si ON si.id = sic.invite_id
      WHERE si.tender_id = tender_responses.tender_id
        AND sic.profile_id = public.get_my_profile_id()
    )
  )
);

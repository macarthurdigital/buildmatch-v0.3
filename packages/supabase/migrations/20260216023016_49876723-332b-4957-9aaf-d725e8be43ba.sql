
-- Create security definer function to check tender ownership without triggering RLS
CREATE OR REPLACE FUNCTION public.is_my_tender(p_tender_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM tenders
    WHERE id = p_tender_id
      AND builder_id = get_my_profile_id()
  );
$$;

-- Drop the problematic policy on tender_responses
DROP POLICY IF EXISTS "Builders can view responses to own tenders" ON public.tender_responses;

-- Recreate using security definer function
CREATE POLICY "Builders can view responses to own tenders"
ON public.tender_responses
FOR SELECT
USING (is_my_tender(tender_id));

-- Also fix the tenders policies that reference other tables to be safe
-- Drop and recreate the sub-view policies using security definer approach
DROP POLICY IF EXISTS "Responding subs can view tenders" ON public.tenders;

CREATE OR REPLACE FUNCTION public.has_tender_response(p_tender_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM tender_responses
    WHERE tender_id = p_tender_id
      AND subcontractor_id = get_my_profile_id()
  );
$$;

CREATE POLICY "Responding subs can view tenders"
ON public.tenders
FOR SELECT
USING (has_tender_response(id));

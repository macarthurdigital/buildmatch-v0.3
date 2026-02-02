-- Fix: Add RLS policies that enforce application_status at database level for subcontractor actions
-- This adds server-side enforcement in addition to the existing client-side checks

-- Create a helper function to check if a subcontractor is approved
CREATE OR REPLACE FUNCTION public.is_approved_subcontractor(profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.subcontractor_profiles sp
    JOIN public.profiles p ON p.id = sp.profile_id
    WHERE sp.profile_id = profile_id
      AND sp.application_status = 'approved'
      AND p.role = 'subcontractor'
  );
$$;

-- Add comment for documentation
COMMENT ON FUNCTION public.is_approved_subcontractor(uuid) IS 'Checks if a subcontractor profile has been approved. Used in RLS policies to enforce application status at database level.';

-- Update bids table policies to require approved status for INSERT
DROP POLICY IF EXISTS "Subcontractors can create bids" ON public.bids;
CREATE POLICY "Approved subcontractors can create bids"
ON public.bids
FOR INSERT
TO authenticated
WITH CHECK (
  subcontractor_id = (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  AND public.is_approved_subcontractor(subcontractor_id)
);

-- Update bids table policies to require approved status for UPDATE
DROP POLICY IF EXISTS "Subcontractors can update own pending bids" ON public.bids;
CREATE POLICY "Approved subcontractors can update own pending bids"
ON public.bids
FOR UPDATE
TO authenticated
USING (
  subcontractor_id = (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  AND status = 'pending'
  AND public.is_approved_subcontractor(subcontractor_id)
);

-- Update site_visit_requests policies to require approved status for INSERT
DROP POLICY IF EXISTS "Subcontractors can create site visit requests" ON public.site_visit_requests;
CREATE POLICY "Approved subcontractors can create site visit requests"
ON public.site_visit_requests
FOR INSERT
TO authenticated
WITH CHECK (
  subcontractor_id = (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  AND public.is_approved_subcontractor(subcontractor_id)
);

-- Update preferred_contacts - subcontractor can only be added if approved
-- Note: This is typically added by builders, but we ensure the subcontractor is valid
DROP POLICY IF EXISTS "Builders can add preferred contacts" ON public.preferred_contacts;
CREATE POLICY "Builders can add approved subcontractors as preferred contacts"
ON public.preferred_contacts
FOR INSERT
TO authenticated
WITH CHECK (
  builder_id = (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  AND public.is_approved_subcontractor(subcontractor_id)
);

-- Add policy comment for documentation
COMMENT ON TABLE public.bids IS 'Subcontractors must have approved application_status to create or update bids. Enforced via RLS using is_approved_subcontractor function.';
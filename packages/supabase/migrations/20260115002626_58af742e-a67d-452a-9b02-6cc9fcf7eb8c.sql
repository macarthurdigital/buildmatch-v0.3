-- Create a public view for subcontractor profiles that hides sensitive fields
CREATE VIEW public.subcontractor_profiles_public
WITH (security_invoker=on) AS
SELECT 
  id,
  profile_id,
  trades,
  service_areas,
  years_experience,
  bio,
  portfolio_images,
  hourly_rate,
  website,
  application_status,
  created_at,
  updated_at
  -- Excludes: business_address, license_number, insurance_provider, insurance_expiry, rejection_reason, reviewed_at, reviewed_by
FROM public.subcontractor_profiles;

-- Update the existing policy to be more restrictive on the base table
-- First drop the overly permissive policy
DROP POLICY IF EXISTS "Anyone can view subcontractor profiles" ON public.subcontractor_profiles;

-- Create a new policy that only allows viewing your own profile or if you're an admin
CREATE POLICY "Users can view own subcontractor profile"
ON public.subcontractor_profiles
FOR SELECT
USING (
  profile_id = public.get_my_profile_id()
  OR public.has_role(auth.uid(), 'admin')
);

-- Create a policy allowing connected users (builders who have received bids) to view subcontractor profiles
CREATE POLICY "Connected users can view subcontractor profiles"
ON public.subcontractor_profiles
FOR SELECT
USING (
  profile_id = ANY(public.get_connected_profile_ids())
);
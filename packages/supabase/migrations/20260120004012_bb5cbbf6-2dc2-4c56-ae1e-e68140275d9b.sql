-- Drop the existing public view
DROP VIEW IF EXISTS public.subcontractor_profiles_public;

-- Recreate the public view WITHOUT sensitive business fields
-- (Excludes: business_address, license_number, insurance_provider, insurance_expiry, rejection_reason, reviewed_at, reviewed_by)
CREATE VIEW public.subcontractor_profiles_public
WITH (security_invoker=on) AS
SELECT 
    id,
    profile_id,
    trades,
    years_experience,
    hourly_rate,
    bio,
    service_areas,
    portfolio_images,
    is_gst_registered,
    website,
    application_status,
    created_at,
    updated_at
FROM public.subcontractor_profiles
WHERE application_status = 'approved';

-- Drop the old overly permissive SELECT policy
DROP POLICY IF EXISTS "Anyone can view approved subcontractor profiles" ON public.subcontractor_profiles;

-- Create new restrictive SELECT policy - only owners and connected users can see full data
CREATE POLICY "Owners and connected users can view full subcontractor profile"
ON public.subcontractor_profiles
FOR SELECT
USING (
    -- Owner can see their own profile
    profile_id = public.get_my_profile_id()
    OR
    -- Connected users (builders who have business relationship) can see full profile
    profile_id = ANY(public.get_connected_profile_ids())
    OR
    -- Admins can see all
    public.has_role(auth.uid(), 'admin')
);
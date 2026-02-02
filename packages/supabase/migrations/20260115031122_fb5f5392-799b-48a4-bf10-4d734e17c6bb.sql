-- Add GST registration flag to subcontractor profiles
ALTER TABLE public.subcontractor_profiles
ADD COLUMN is_gst_registered boolean NOT NULL DEFAULT false;

-- Add GST inclusive flag to bids (whether the quoted amount includes GST)
ALTER TABLE public.bids
ADD COLUMN is_gst_inclusive boolean NOT NULL DEFAULT true;

-- Update the public view to include GST registration status
DROP VIEW IF EXISTS public.subcontractor_profiles_public;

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
  is_gst_registered,
  created_at,
  updated_at
FROM public.subcontractor_profiles;
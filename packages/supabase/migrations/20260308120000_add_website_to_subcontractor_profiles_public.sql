-- Add website to subcontractor_profiles_public so the builder profile page can load
-- (page selects bio, trades, years_experience, hourly_rate, portfolio_images, service_areas, website)
DROP VIEW IF EXISTS public.subcontractor_profiles_public;

CREATE VIEW public.subcontractor_profiles_public AS
SELECT
  profile_id,
  trades,
  service_areas,
  bio,
  years_experience,
  hourly_rate,
  portfolio_images,
  website,
  insurance_public_liability,
  insurance_workers_comp,
  pi_insurance_held
FROM public.subcontractor_profiles
WHERE application_status = 'approved';

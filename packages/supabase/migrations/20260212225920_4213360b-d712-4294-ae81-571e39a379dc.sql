-- Add missing insurance fields for Workers Comp and PI
ALTER TABLE public.subcontractor_profiles 
  ADD COLUMN IF NOT EXISTS insurance_workers_comp_expiry date,
  ADD COLUMN IF NOT EXISTS insurance_workers_comp_policy_number text,
  ADD COLUMN IF NOT EXISTS pi_insurance_url text;

-- Also update the public view if it exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_views WHERE viewname = 'subcontractor_profiles_public') THEN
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
        insurance_public_liability,
        insurance_workers_comp,
        pi_insurance_held
      FROM public.subcontractor_profiles
      WHERE application_status = 'approved';
  END IF;
END $$;
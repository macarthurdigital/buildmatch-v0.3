-- Drop dependent views first
DROP VIEW IF EXISTS public.jobs_public;
DROP VIEW IF EXISTS public.subcontractor_profiles_public;

-- Drop dependent function
DROP FUNCTION IF EXISTS public.get_premium_subcontractors_by_trade(trade_type, integer);

-- Update any existing jobs using micro_cement to use venetian_plaster
UPDATE public.jobs SET trade_type = 'venetian_plaster' WHERE trade_type = 'micro_cement';

-- Update any existing subcontractor_profiles that have micro_cement in their trades array
UPDATE public.subcontractor_profiles 
SET trades = array_remove(trades, 'micro_cement'::trade_type) || ARRAY['venetian_plaster'::trade_type]
WHERE 'micro_cement' = ANY(trades) AND NOT 'venetian_plaster' = ANY(trades);

-- For profiles that have both, just remove micro_cement
UPDATE public.subcontractor_profiles 
SET trades = array_remove(trades, 'micro_cement'::trade_type)
WHERE 'micro_cement' = ANY(trades) AND 'venetian_plaster' = ANY(trades);

-- Remove micro_cement from the enum (need to recreate the type)
CREATE TYPE trade_type_new AS ENUM (
  'venetian_plaster',
  'electrician',
  'plumber',
  'carpenter',
  'painter',
  'tiler',
  'roofer',
  'landscaper',
  'concreter',
  'bricklayer',
  'plasterer',
  'hvac',
  'glazier',
  'flooring',
  'demolition',
  'excavation',
  'other'
);

-- Drop the default on trades column before altering type
ALTER TABLE public.subcontractor_profiles ALTER COLUMN trades DROP DEFAULT;

-- Update columns to use new type
ALTER TABLE public.jobs 
  ALTER COLUMN trade_type TYPE trade_type_new 
  USING trade_type::text::trade_type_new;

ALTER TABLE public.subcontractor_profiles 
  ALTER COLUMN trades TYPE trade_type_new[] 
  USING trades::text[]::trade_type_new[];

-- Restore default
ALTER TABLE public.subcontractor_profiles ALTER COLUMN trades SET DEFAULT '{}';

-- Drop old type and rename new one
DROP TYPE trade_type;
ALTER TYPE trade_type_new RENAME TO trade_type;

-- Recreate the function with new type
CREATE OR REPLACE FUNCTION public.get_premium_subcontractors_by_trade(trade trade_type, limit_count integer DEFAULT 5)
RETURNS TABLE(profile_id uuid, full_name text, company_name text, years_experience integer, avg_rating numeric, total_reviews bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT 
    p.id as profile_id,
    p.full_name,
    p.company_name,
    sp.years_experience,
    COALESCE(AVG(r.rating), 0) as avg_rating,
    COUNT(r.id) as total_reviews
  FROM profiles p
  JOIN subcontractor_profiles sp ON sp.profile_id = p.id
  JOIN subscriptions s ON s.profile_id = p.id
  LEFT JOIN reviews r ON r.reviewee_id = p.id
  WHERE p.role = 'subcontractor'
    AND trade = ANY(sp.trades)
    AND sp.application_status = 'approved'
    AND s.status = 'active'
    AND s.plan_type = 'premium'
    AND s.current_period_end > now()
  GROUP BY p.id, p.full_name, p.company_name, sp.years_experience
  ORDER BY avg_rating DESC, total_reviews DESC
  LIMIT limit_count;
$$;

-- Recreate the views
CREATE VIEW public.jobs_public WITH (security_invoker=on) AS
SELECT 
  id,
  builder_id,
  title,
  description,
  trade_type,
  location,
  suburb,
  state,
  NULL::numeric AS budget_min,
  NULL::numeric AS budget_max,
  start_date,
  end_date,
  status,
  insurance_required,
  site_access_details,
  images,
  created_at,
  updated_at
FROM public.jobs;

CREATE VIEW public.subcontractor_profiles_public WITH (security_invoker=on) AS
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
FROM public.subcontractor_profiles;

-- Grant access to views
GRANT SELECT ON public.jobs_public TO authenticated, anon;
GRANT SELECT ON public.subcontractor_profiles_public TO authenticated, anon;
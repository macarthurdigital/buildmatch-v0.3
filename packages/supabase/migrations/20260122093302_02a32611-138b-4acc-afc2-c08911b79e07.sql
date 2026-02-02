-- Public-safe builder profile accessor (for subcontractors viewing builders)
CREATE OR REPLACE FUNCTION public.get_builder_public_profile(p_builder_profile_id uuid)
RETURNS TABLE(
  id uuid,
  full_name text,
  company_name text,
  bio text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT p.id, p.full_name, p.company_name, p.bio
  FROM public.profiles p
  WHERE p.id = p_builder_profile_id
    AND p.role = 'builder'
  LIMIT 1;
$$;

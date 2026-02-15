-- Drop and recreate the function with the new return type
DROP FUNCTION IF EXISTS public.get_builder_public_profile(uuid);

CREATE FUNCTION public.get_builder_public_profile(p_builder_profile_id uuid)
 RETURNS TABLE(id uuid, full_name text, company_name text, bio text, company_documents text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
 SET row_security TO 'off'
AS $$
  SELECT p.id, p.full_name, p.company_name, p.bio, p.company_documents
  FROM public.profiles p
  WHERE p.id = p_builder_profile_id
    AND (
      p.role = 'builder'
      OR EXISTS (SELECT 1 FROM public.dual_access_users d WHERE d.profile_id = p.id)
    )
  LIMIT 1;
$$;
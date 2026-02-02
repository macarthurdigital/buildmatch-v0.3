-- Drop the view we just created (can't apply RLS to views directly)
DROP VIEW IF EXISTS public.profiles_public;

-- Create a security definer function to get connected profiles with limited fields
CREATE OR REPLACE FUNCTION public.get_connected_profiles_safe()
RETURNS TABLE (
  id uuid,
  user_id uuid,
  role user_role,
  full_name text,
  company_name text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    p.id,
    p.user_id,
    p.role,
    p.full_name,
    p.company_name,
    p.created_at
  FROM public.profiles p
  WHERE p.id = ANY (public.get_connected_profile_ids())
$$;

-- Add comment explaining usage
COMMENT ON FUNCTION public.get_connected_profiles_safe IS 'Returns connected profiles with only public-safe fields (excludes email, phone, ABN). Use this function instead of querying profiles directly for connected users.';
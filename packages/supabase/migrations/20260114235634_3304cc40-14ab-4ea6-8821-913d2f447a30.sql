-- Step 1: Drop the existing function first to allow signature change
DROP FUNCTION IF EXISTS public.get_connected_profiles_safe();

-- Step 2: Recreate the function with the correct signature that matches the view
-- This function uses the secure view instead of direct table access
CREATE FUNCTION public.get_connected_profiles_safe()
RETURNS TABLE (
  id uuid,
  user_id uuid,
  role user_role,
  full_name text,
  company_name text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    pp.id,
    pp.user_id,
    pp.role,
    pp.full_name,
    pp.company_name,
    pp.created_at,
    pp.updated_at
  FROM profiles_public pp
  WHERE pp.id = ANY(get_connected_profile_ids());
$$;

-- Step 3: Drop the old overly permissive policy
DROP POLICY IF EXISTS "Users can view profiles with restrictions" ON public.profiles;

-- Step 4: Create a new restrictive policy: users can ONLY view their OWN profile directly
-- For other users' profiles, they must use the profiles_public view via get_connected_profiles_safe()
CREATE POLICY "Users can view own profile only"
  ON public.profiles FOR SELECT
  USING (user_id = auth.uid());
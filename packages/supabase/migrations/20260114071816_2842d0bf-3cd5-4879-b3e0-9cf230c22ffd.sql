-- Drop the overly restrictive policy that breaks foreign key joins
DROP POLICY IF EXISTS "Users can view own profile only" ON public.profiles;

-- Create a balanced policy that allows:
-- 1. Full access to own profile
-- 2. Limited access to connected profiles (through joins)
-- The application code should only select non-sensitive fields for connected users
CREATE POLICY "Users can view profiles with restrictions"
ON public.profiles
FOR SELECT
USING (
  user_id = auth.uid() 
  OR id = ANY (public.get_connected_profile_ids())
);

-- Add comment explaining the security model
COMMENT ON TABLE public.profiles IS 'User profiles. RLS allows viewing connected profiles for joins. Application code MUST only select public fields (full_name, company_name, role) when displaying connected profiles. For sensitive fields, use get_connected_profiles_safe() function.';
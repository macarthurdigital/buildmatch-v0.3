-- Drop all SELECT policies on profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view profiles of business connections" ON public.profiles;

-- Create a single unified SELECT policy using the helper function
CREATE POLICY "Users can view profiles" 
ON public.profiles 
FOR SELECT 
TO authenticated
USING (
  -- Can always view own profile
  user_id = auth.uid()
  OR
  -- Can view subcontractors who bid on user's jobs
  id IN (
    SELECT DISTINCT b.subcontractor_id
    FROM bids b
    JOIN jobs j ON b.job_id = j.id
    WHERE j.builder_id = public.get_my_profile_id()
  )
  OR
  -- Can view builders whose jobs user bid on
  id IN (
    SELECT DISTINCT j.builder_id
    FROM jobs j
    JOIN bids b ON b.job_id = j.id
    WHERE b.subcontractor_id = public.get_my_profile_id()
  )
  OR
  -- Can view preferred contacts
  id IN (
    SELECT pc.subcontractor_id
    FROM preferred_contacts pc
    WHERE pc.builder_id = public.get_my_profile_id()
  )
);
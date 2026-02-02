-- Create a security definer function to get current user's profile ID without triggering RLS
CREATE OR REPLACE FUNCTION public.get_my_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1
$$;

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view profiles of business connections" ON public.profiles;

-- Recreate the policy using the helper function to avoid recursion
CREATE POLICY "Users can view profiles of business connections" 
ON public.profiles 
FOR SELECT 
TO authenticated
USING (
  -- User can see subcontractors who have bid on their jobs
  id IN (
    SELECT DISTINCT b.subcontractor_id
    FROM bids b
    JOIN jobs j ON b.job_id = j.id
    WHERE j.builder_id = public.get_my_profile_id()
  )
  OR
  -- User can see builders whose jobs they've bid on
  id IN (
    SELECT DISTINCT j.builder_id
    FROM jobs j
    JOIN bids b ON b.job_id = j.id
    WHERE b.subcontractor_id = public.get_my_profile_id()
  )
  OR
  -- User can see their preferred contacts
  id IN (
    SELECT pc.subcontractor_id
    FROM preferred_contacts pc
    WHERE pc.builder_id = public.get_my_profile_id()
  )
);
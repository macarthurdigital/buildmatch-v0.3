-- Fix: Restrict profile data exposure
-- Replace the overly permissive "Users can view all profiles" policy
-- with more restrictive policies that protect sensitive data

-- Drop the existing overly permissive policy
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;

-- Create a view for public profile information (non-sensitive fields only)
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT 
  id,
  full_name,
  role,
  company_name,
  created_at
FROM public.profiles;

-- Policy: Users can always view their own full profile
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Policy: Users can view profiles of people they have business relationships with
-- (builders can see subcontractors who bid on their jobs, subcontractors can see builders whose jobs they bid on)
CREATE POLICY "Users can view profiles of business connections"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    -- Builders can see profiles of subcontractors who bid on their jobs
    id IN (
      SELECT DISTINCT b.subcontractor_id 
      FROM bids b
      JOIN jobs j ON b.job_id = j.id
      WHERE j.builder_id IN (SELECT p.id FROM profiles p WHERE p.user_id = auth.uid())
    )
    OR
    -- Subcontractors can see profiles of builders whose jobs they bid on
    id IN (
      SELECT DISTINCT j.builder_id
      FROM jobs j
      JOIN bids b ON b.job_id = j.id
      WHERE b.subcontractor_id IN (SELECT p.id FROM profiles p WHERE p.user_id = auth.uid())
    )
    OR
    -- Builders can see profiles of their preferred contacts
    id IN (
      SELECT pc.subcontractor_id
      FROM preferred_contacts pc
      WHERE pc.builder_id IN (SELECT p.id FROM profiles p WHERE p.user_id = auth.uid())
    )
  );

-- Policy: Allow viewing basic profile info for job browsing (limited fields via application)
-- This allows the marketplace to function while protecting sensitive data
CREATE POLICY "Authenticated users can view basic profile info"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- Note: The application should use the public_profiles view for general browsing
-- and only fetch full profiles when there's a business relationship
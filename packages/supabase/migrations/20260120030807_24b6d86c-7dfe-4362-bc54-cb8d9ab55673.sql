-- Fix: Remove overly permissive RLS policies that expose sensitive business data to connected users
-- Connected users should only access non-sensitive data via subcontractor_profiles_public view

-- Drop the overly permissive policies that allow connected users to see sensitive fields
DROP POLICY IF EXISTS "Connected users can view subcontractor profiles" ON public.subcontractor_profiles;
DROP POLICY IF EXISTS "Owners and connected users can view full subcontractor profile" ON public.subcontractor_profiles;

-- Keep owner-only access for full profile data (sensitive fields)
-- This policy already exists: "Subcontractors can view own profile"
-- This policy already exists: "Users can view own subcontractor profile"

-- Ensure the subcontractor_profiles_public view is properly configured
-- It already excludes: license_number, insurance_provider, insurance_expiry, business_address, rejection_reason, reviewed_at, reviewed_by
-- Connected users should query this view instead of the base table

-- Add a comment to document the security design
COMMENT ON TABLE public.subcontractor_profiles IS 'Sensitive business data (license_number, insurance_provider, insurance_expiry, business_address) is only accessible to the profile owner and admins. Connected users must use subcontractor_profiles_public view for non-sensitive data.';
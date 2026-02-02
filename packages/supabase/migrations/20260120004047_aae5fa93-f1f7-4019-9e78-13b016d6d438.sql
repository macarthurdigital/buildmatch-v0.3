-- Drop the existing public view
DROP VIEW IF EXISTS public.profiles_public;

-- Recreate the public view WITH security_invoker and excluding sensitive fields
-- (Excludes: email, phone, abn - only shows non-sensitive public info)
CREATE VIEW public.profiles_public
WITH (security_invoker=on) AS
SELECT 
    id,
    user_id,
    role,
    full_name,
    company_name,
    created_at,
    updated_at
FROM public.profiles;

-- Add policy for connected users to view limited profile data through the main table
-- This allows builders/subcontractors with business relationships to see each other
CREATE POLICY "Connected users can view profiles"
ON public.profiles
FOR SELECT
USING (
    -- Connected users can see profiles they have business relationships with
    id = ANY(public.get_connected_profile_ids())
);
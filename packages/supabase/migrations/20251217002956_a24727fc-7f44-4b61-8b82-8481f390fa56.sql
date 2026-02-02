-- Fix: Remove the overly permissive policy and drop the security definer view
-- The view approach introduces security complexities - use RLS-only approach instead

-- Drop the security definer view (not needed, adds complexity)
DROP VIEW IF EXISTS public.public_profiles;

-- Remove the overly permissive policy that defeats the purpose
DROP POLICY IF EXISTS "Authenticated users can view basic profile info" ON public.profiles;
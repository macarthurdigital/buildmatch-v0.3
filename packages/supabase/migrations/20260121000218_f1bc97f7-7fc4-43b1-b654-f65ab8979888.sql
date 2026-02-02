-- Add application_status to profiles table for builder approval
ALTER TABLE public.profiles 
ADD COLUMN application_status text NOT NULL DEFAULT 'pending';

-- Add reviewed_at and reviewed_by columns for tracking
ALTER TABLE public.profiles 
ADD COLUMN reviewed_at timestamp with time zone,
ADD COLUMN reviewed_by uuid;

-- Update existing builders to be approved (grandfather them in)
UPDATE public.profiles 
SET application_status = 'approved' 
WHERE role = 'builder';

-- Subcontractors use subcontractor_profiles for their status, so mark them as N/A
UPDATE public.profiles 
SET application_status = 'not_applicable' 
WHERE role = 'subcontractor';

-- Create index for faster lookups
CREATE INDEX idx_profiles_application_status ON public.profiles(application_status);

-- Create a function to check if a builder is approved
CREATE OR REPLACE FUNCTION public.is_approved_builder(profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = profile_id
      AND p.role = 'builder'
      AND p.application_status = 'approved'
  )
$$;
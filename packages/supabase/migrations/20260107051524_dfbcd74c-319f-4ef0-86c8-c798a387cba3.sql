-- Add application status to subcontractor_profiles for invite-only vetting
ALTER TABLE public.subcontractor_profiles 
ADD COLUMN application_status text NOT NULL DEFAULT 'pending' 
CHECK (application_status IN ('pending', 'approved', 'rejected'));

-- Add rejection reason for admin feedback
ALTER TABLE public.subcontractor_profiles 
ADD COLUMN rejection_reason text;

-- Add reviewed_at timestamp
ALTER TABLE public.subcontractor_profiles 
ADD COLUMN reviewed_at timestamp with time zone;

-- Add reviewed_by to track which admin approved/rejected
ALTER TABLE public.subcontractor_profiles 
ADD COLUMN reviewed_by uuid REFERENCES auth.users(id);
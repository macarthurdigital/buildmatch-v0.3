-- Add private job support
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS is_private BOOLEAN NOT NULL DEFAULT false;

-- Create job_invites table to track which preferred contacts are invited to private jobs
CREATE TABLE public.job_invites (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(job_id, subcontractor_id)
);

-- Enable RLS
ALTER TABLE public.job_invites ENABLE ROW LEVEL SECURITY;

-- Builder can manage invites for their own jobs
CREATE POLICY "Builders can view invites for their jobs" 
ON public.job_invites 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.jobs 
    WHERE jobs.id = job_invites.job_id 
    AND jobs.builder_id = public.get_my_profile_id()
  )
);

CREATE POLICY "Builders can create invites for their jobs" 
ON public.job_invites 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.jobs 
    WHERE jobs.id = job_invites.job_id 
    AND jobs.builder_id = public.get_my_profile_id()
  )
);

CREATE POLICY "Builders can delete invites for their jobs" 
ON public.job_invites 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.jobs 
    WHERE jobs.id = job_invites.job_id 
    AND jobs.builder_id = public.get_my_profile_id()
  )
);

-- Subcontractors can see if they are invited
CREATE POLICY "Subcontractors can view their own invites" 
ON public.job_invites 
FOR SELECT 
USING (subcontractor_id = public.get_my_profile_id());

-- Create index for faster lookups
CREATE INDEX idx_job_invites_job_id ON public.job_invites(job_id);
CREATE INDEX idx_job_invites_subcontractor_id ON public.job_invites(subcontractor_id);
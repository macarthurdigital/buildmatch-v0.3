-- Drop the existing check constraint and add new one with updated statuses
ALTER TABLE public.job_milestones DROP CONSTRAINT IF EXISTS job_milestones_status_check;

-- Add new check constraint with all valid statuses
ALTER TABLE public.job_milestones 
ADD CONSTRAINT job_milestones_status_check 
CHECK (status IN ('pending', 'work_complete', 'approved', 'disputed', 'paid'));
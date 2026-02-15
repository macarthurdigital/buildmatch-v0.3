
-- Add rejection reason and notes to time_logs
ALTER TABLE public.time_logs 
ADD COLUMN rejection_reason text,
ADD COLUMN rejection_notes text;

-- Add workers and duration fields to bids for better hourly estimates
ALTER TABLE public.bids 
ADD COLUMN estimated_workers INTEGER DEFAULT 1,
ADD COLUMN duration_type TEXT DEFAULT 'hours' CHECK (duration_type IN ('hours', 'days', 'weeks'));

-- Add comments for clarity
COMMENT ON COLUMN public.bids.estimated_workers IS 'Number of workers estimated for hourly rate jobs';
COMMENT ON COLUMN public.bids.duration_type IS 'Unit type for estimated_hours: hours, days, or weeks';
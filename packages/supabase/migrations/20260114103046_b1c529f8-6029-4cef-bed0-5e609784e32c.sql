-- Add workers_count to time_logs for multi-worker tracking
ALTER TABLE public.time_logs 
ADD COLUMN workers_count INTEGER NOT NULL DEFAULT 1;

-- Add comment for clarity
COMMENT ON COLUMN public.time_logs.workers_count IS 'Number of workers on site for this time entry';
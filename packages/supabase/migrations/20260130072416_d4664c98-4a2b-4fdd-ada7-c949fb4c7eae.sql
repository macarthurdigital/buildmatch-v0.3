-- Add worker_details JSONB column to store individual worker breakdowns
-- Format: [{"id": "1", "rate": 75, "hours": 8}, {"id": "2", "rate": 75, "hours": 6}]
ALTER TABLE public.time_logs ADD COLUMN IF NOT EXISTS worker_details jsonb DEFAULT NULL;

-- Add total_amount column to store the actual calculated amount
ALTER TABLE public.time_logs ADD COLUMN IF NOT EXISTS total_amount numeric DEFAULT NULL;

COMMENT ON COLUMN public.time_logs.worker_details IS 'Array of worker breakdowns with id, rate, and hours for each worker';
COMMENT ON COLUMN public.time_logs.total_amount IS 'Total amount for this time log entry (sum of all workers rate x hours)';
COMMENT ON COLUMN public.time_logs.hours_worked IS 'Total hours worked across all workers (not per worker)';
COMMENT ON COLUMN public.time_logs.workers_count IS 'Number of workers in this entry';
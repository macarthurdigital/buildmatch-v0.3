-- Add amount_ex_gst column to jobs table for commission calculation
-- This stores the job value excluding GST, typically set from the accepted bid amount

ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS amount_ex_gst NUMERIC NULL;

COMMENT ON COLUMN public.jobs.amount_ex_gst IS 'Job value excluding GST, typically from accepted bid amount. Used for commission rate calculation.';

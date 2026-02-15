-- Add attachments array column to time_logs for receipts and other documents
ALTER TABLE public.time_logs
ADD COLUMN attachments text[] DEFAULT '{}'::text[];

-- Migrate existing timesheet_url data into the new attachments array
UPDATE public.time_logs
SET attachments = ARRAY[timesheet_url]
WHERE timesheet_url IS NOT NULL AND timesheet_url != '';
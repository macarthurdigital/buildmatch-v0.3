-- Add time_slots column to store time windows for each proposed date
-- Format: JSONB object with date keys and time range values (e.g., {"2025-01-30": "09:00-12:00"})
ALTER TABLE public.site_visit_requests
ADD COLUMN time_slots JSONB DEFAULT '{}'::jsonb;
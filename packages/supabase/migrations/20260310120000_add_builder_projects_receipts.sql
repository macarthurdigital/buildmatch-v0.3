-- Add receipts column to builder_projects (same pattern as plans, schedules, photos)
ALTER TABLE public.builder_projects
ADD COLUMN IF NOT EXISTS receipts JSONB NOT NULL DEFAULT '[]'::jsonb;

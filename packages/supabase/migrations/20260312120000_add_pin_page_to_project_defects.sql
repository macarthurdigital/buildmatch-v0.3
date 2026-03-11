-- Add pin_page to project_defects for PDF plan pagination (1-based page when plan is a PDF).
ALTER TABLE public.project_defects ADD COLUMN IF NOT EXISTS pin_page integer DEFAULT 1;
COMMENT ON COLUMN public.project_defects.pin_page IS '1-based PDF page when plan is a PDF';

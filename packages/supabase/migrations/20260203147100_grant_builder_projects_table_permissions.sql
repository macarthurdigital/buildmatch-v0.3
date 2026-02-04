-- Fix 403 when accessing builder projects (GET /rest/v1/builder_projects)
-- RLS policies exist; authenticated and anon roles need table-level GRANTs

GRANT SELECT, INSERT, UPDATE, DELETE ON public.builder_projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.builder_projects TO anon;

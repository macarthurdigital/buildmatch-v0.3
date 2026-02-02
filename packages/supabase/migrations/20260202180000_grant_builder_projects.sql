-- Fix 403 "permission denied for table builder_projects"
-- RLS policies exist but authenticated role needs table-level GRANT to access the table

GRANT SELECT, INSERT, UPDATE, DELETE ON public.builder_projects TO authenticated;

ALTER TABLE public.builder_projects
ADD COLUMN IF NOT EXISTS budget NUMERIC;

-- Create builder_projects table to group jobs
CREATE TABLE public.builder_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  builder_id UUID NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  suburb TEXT NOT NULL,
  state TEXT NOT NULL,
  site_access_details TEXT,
  plans JSONB DEFAULT '[]'::jsonb,
  schedules JSONB DEFAULT '[]'::jsonb,
  photos JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add project_id to jobs table
ALTER TABLE public.jobs ADD COLUMN project_id UUID REFERENCES public.builder_projects(id);

-- Enable RLS
ALTER TABLE public.builder_projects ENABLE ROW LEVEL SECURITY;

-- RLS Policies for builder_projects
CREATE POLICY "Builders can view own projects"
  ON public.builder_projects FOR SELECT
  USING (builder_id = get_my_profile_id());

CREATE POLICY "Builders can create own projects"
  ON public.builder_projects FOR INSERT
  WITH CHECK (builder_id = get_my_profile_id());

CREATE POLICY "Builders can update own projects"
  ON public.builder_projects FOR UPDATE
  USING (builder_id = get_my_profile_id());

CREATE POLICY "Builders can delete own projects"
  ON public.builder_projects FOR DELETE
  USING (builder_id = get_my_profile_id() AND NOT EXISTS (
    SELECT 1 FROM jobs WHERE project_id = builder_projects.id
  ));

-- Add trigger for updated_at
CREATE TRIGGER update_builder_projects_updated_at
  BEFORE UPDATE ON public.builder_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster lookups
CREATE INDEX idx_jobs_project_id ON public.jobs(project_id);
CREATE INDEX idx_builder_projects_builder_id ON public.builder_projects(builder_id);

-- Create storage bucket for project documents
INSERT INTO storage.buckets (id, name, public) VALUES ('project-documents', 'project-documents', false);

-- Storage policies for project documents
CREATE POLICY "Builders can view own project documents"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'project-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Builders can upload project documents"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'project-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Builders can delete own project documents"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'project-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
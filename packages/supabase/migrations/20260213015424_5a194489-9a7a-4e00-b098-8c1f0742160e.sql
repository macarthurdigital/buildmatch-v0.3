
-- Add stonemason to trade_type enum
ALTER TYPE trade_type ADD VALUE IF NOT EXISTS 'stonemason';

-- Create job document depository folders table
CREATE TABLE public.job_depot_folders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  parent_folder_id UUID REFERENCES public.job_depot_folders(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  owner_type TEXT NOT NULL DEFAULT 'builder' CHECK (owner_type IN ('builder', 'subcontractor')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create job document depository files table
CREATE TABLE public.job_depot_files (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  folder_id UUID REFERENCES public.job_depot_folders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  file_size BIGINT,
  file_type TEXT,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id),
  owner_type TEXT NOT NULL DEFAULT 'builder' CHECK (owner_type IN ('builder', 'subcontractor')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.job_depot_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_depot_files ENABLE ROW LEVEL SECURITY;

-- RLS: Builders can manage their own job depot folders
CREATE POLICY "Builders can manage depot folders on own jobs"
ON public.job_depot_folders FOR ALL
USING (
  owner_type = 'builder' AND
  job_id IN (SELECT j.id FROM jobs j WHERE j.builder_id = get_my_profile_id())
)
WITH CHECK (
  owner_type = 'builder' AND
  job_id IN (SELECT j.id FROM jobs j WHERE j.builder_id = get_my_profile_id())
);

-- RLS: Subcontractors can manage their own depot folders
CREATE POLICY "Subcontractors can manage depot folders on accepted jobs"
ON public.job_depot_folders FOR ALL
USING (
  owner_type = 'subcontractor' AND
  job_id IN (SELECT b.job_id FROM bids b WHERE b.subcontractor_id = get_my_profile_id() AND b.status = 'accepted')
)
WITH CHECK (
  owner_type = 'subcontractor' AND
  job_id IN (SELECT b.job_id FROM bids b WHERE b.subcontractor_id = get_my_profile_id() AND b.status = 'accepted')
);

-- RLS: Builders can manage their own job depot files
CREATE POLICY "Builders can manage depot files on own jobs"
ON public.job_depot_files FOR ALL
USING (
  owner_type = 'builder' AND
  job_id IN (SELECT j.id FROM jobs j WHERE j.builder_id = get_my_profile_id())
)
WITH CHECK (
  owner_type = 'builder' AND
  job_id IN (SELECT j.id FROM jobs j WHERE j.builder_id = get_my_profile_id())
);

-- RLS: Subcontractors can manage their own depot files
CREATE POLICY "Subcontractors can manage depot files on accepted jobs"
ON public.job_depot_files FOR ALL
USING (
  owner_type = 'subcontractor' AND
  job_id IN (SELECT b.job_id FROM bids b WHERE b.subcontractor_id = get_my_profile_id() AND b.status = 'accepted')
)
WITH CHECK (
  owner_type = 'subcontractor' AND
  job_id IN (SELECT b.job_id FROM bids b WHERE b.subcontractor_id = get_my_profile_id() AND b.status = 'accepted')
);

-- Create storage bucket for job depot files
INSERT INTO storage.buckets (id, name, public) VALUES ('job-depot-files', 'job-depot-files', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for job depot files
CREATE POLICY "Authenticated users can upload depot files"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'job-depot-files' AND auth.uid() IS NOT NULL);

CREATE POLICY "Anyone can view depot files"
ON storage.objects FOR SELECT
USING (bucket_id = 'job-depot-files');

CREATE POLICY "Users can delete own depot files"
ON storage.objects FOR DELETE
USING (bucket_id = 'job-depot-files' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Add indexes
CREATE INDEX idx_job_depot_folders_job_id ON public.job_depot_folders(job_id);
CREATE INDEX idx_job_depot_files_job_id ON public.job_depot_files(job_id);
CREATE INDEX idx_job_depot_files_folder_id ON public.job_depot_files(folder_id);

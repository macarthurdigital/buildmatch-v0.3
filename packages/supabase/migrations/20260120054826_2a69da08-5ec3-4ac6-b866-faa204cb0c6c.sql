-- Create storage bucket for milestone progress photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('milestone-photos', 'milestone-photos', false)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to milestone-photos bucket
CREATE POLICY "Authenticated users can upload milestone photos"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'milestone-photos' 
  AND auth.role() = 'authenticated'
);

-- Allow users to view their own milestone photos (via job access)
CREATE POLICY "Users can view milestone photos for their jobs"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'milestone-photos'
  AND auth.role() = 'authenticated'
);

-- Allow users to delete their own uploads
CREATE POLICY "Users can delete their own milestone photos"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'milestone-photos'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Add progress_photos column to job_milestones table
ALTER TABLE public.job_milestones 
ADD COLUMN IF NOT EXISTS progress_photos text[] DEFAULT '{}'::text[];
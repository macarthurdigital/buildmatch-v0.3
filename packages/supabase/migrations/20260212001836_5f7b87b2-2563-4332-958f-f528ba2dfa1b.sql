
-- Create the builder-company-docs storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('builder-company-docs', 'builder-company-docs', true);

-- Allow authenticated users to upload to their own folder
CREATE POLICY "Users can upload company docs"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'builder-company-docs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow authenticated users to update their own files
CREATE POLICY "Users can update own company docs"
ON storage.objects FOR UPDATE
USING (bucket_id = 'builder-company-docs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow public read access for company logos/docs
CREATE POLICY "Public read access for company docs"
ON storage.objects FOR SELECT
USING (bucket_id = 'builder-company-docs');

-- Allow users to delete their own files
CREATE POLICY "Users can delete own company docs"
ON storage.objects FOR DELETE
USING (bucket_id = 'builder-company-docs' AND auth.uid()::text = (storage.foldername(name))[1]);

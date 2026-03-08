-- Create storage bucket for insurance documents (profile uploads)
INSERT INTO storage.buckets (id, name, public)
VALUES ('insurance-documents', 'insurance-documents', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to their own folder
CREATE POLICY "Users can upload their own insurance documents"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'insurance-documents'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow authenticated users to update their own insurance documents
CREATE POLICY "Users can update their own insurance documents"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'insurance-documents'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow authenticated users to delete their own insurance documents
CREATE POLICY "Users can delete their own insurance documents"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'insurance-documents'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow public read access so "View certificate" links work without signed URLs
CREATE POLICY "Insurance documents are publicly accessible"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'insurance-documents');


-- Create the contract-documents storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('contract-documents', 'contract-documents', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to contract documents
CREATE POLICY "Contract documents are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'contract-documents');

-- Allow authenticated users to upload contract documents
CREATE POLICY "Authenticated users can upload contract documents"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'contract-documents' AND auth.role() = 'authenticated');

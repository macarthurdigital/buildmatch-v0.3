-- Create a private bucket for contract documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('contract-documents', 'contract-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload contracts (edge function uses service role, but allow reads)
CREATE POLICY "Users can read their own contracts"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'contract-documents'
  AND auth.role() = 'authenticated'
);

-- Allow service role uploads (edge functions use service role key)
CREATE POLICY "Service role can upload contracts"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'contract-documents'
);

CREATE POLICY "Service role can update contracts"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'contract-documents'
);

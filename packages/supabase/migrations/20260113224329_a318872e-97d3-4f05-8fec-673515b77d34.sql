-- Create storage bucket for job attachments (photos/documents)
INSERT INTO storage.buckets (id, name, public) VALUES ('job-attachments', 'job-attachments', true);

-- Create storage bucket for SWMS documents
INSERT INTO storage.buckets (id, name, public) VALUES ('swms-documents', 'swms-documents', true);

-- RLS policies for job-attachments bucket
CREATE POLICY "Anyone can view job attachments"
ON storage.objects FOR SELECT
USING (bucket_id = 'job-attachments');

CREATE POLICY "Authenticated users can upload job attachments"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'job-attachments' AND auth.role() = 'authenticated');

CREATE POLICY "Users can delete their own job attachments"
ON storage.objects FOR DELETE
USING (bucket_id = 'job-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);

-- RLS policies for swms-documents bucket
CREATE POLICY "Anyone can view SWMS documents"
ON storage.objects FOR SELECT
USING (bucket_id = 'swms-documents');

CREATE POLICY "Authenticated users can upload SWMS documents"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'swms-documents' AND auth.role() = 'authenticated');

CREATE POLICY "Users can delete their own SWMS documents"
ON storage.objects FOR DELETE
USING (bucket_id = 'swms-documents' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Add swms_url column to bids table for SWMS attachment
ALTER TABLE public.bids ADD COLUMN swms_url TEXT;
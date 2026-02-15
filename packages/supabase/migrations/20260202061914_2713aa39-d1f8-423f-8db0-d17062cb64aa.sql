-- Allow authenticated users to upload to message-attachments bucket
CREATE POLICY "Users can upload their own message attachments"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'message-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow authenticated users to read their own message attachments
CREATE POLICY "Users can read their own message attachments"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'message-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow authenticated users to read attachments from support messages they're part of
-- (This enables viewing attachments in conversations you're involved in)
CREATE POLICY "Users can read message attachments from their support tickets"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'message-attachments' 
  AND EXISTS (
    SELECT 1 FROM public.support_tickets st
    WHERE st.user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.support_messages sm
      WHERE sm.ticket_id = st.id
      AND name LIKE '%' || (storage.foldername(name))[1] || '%'
    )
  )
);
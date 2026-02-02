-- Fix message attachments storage policy to verify conversation membership
-- Drop existing policies
DROP POLICY IF EXISTS "Users can view message attachments in their conversations" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload message attachments" ON storage.objects;

-- Create secure SELECT policy that verifies conversation membership
-- File path format: conversation_id/user_id/filename
CREATE POLICY "Users can view message attachments in their conversations"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'message-attachments'
  AND EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.id::text = (storage.foldername(name))[1]
    AND auth.uid() IN (
      SELECT user_id FROM profiles WHERE id = c.builder_id
      UNION
      SELECT user_id FROM profiles WHERE id = c.subcontractor_id
    )
  )
);

-- Create secure INSERT policy that verifies conversation membership and correct folder
CREATE POLICY "Users can upload message attachments to their conversations"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'message-attachments'
  AND EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.id::text = (storage.foldername(name))[1]
    AND auth.uid() IN (
      SELECT user_id FROM profiles WHERE id = c.builder_id
      UNION
      SELECT user_id FROM profiles WHERE id = c.subcontractor_id
    )
  )
  -- Also verify the second folder segment is the user's own profile id
  AND (storage.foldername(name))[2] IN (
    SELECT id::text FROM profiles WHERE user_id = auth.uid()
  )
);

-- Allow users to delete their own attachments
DROP POLICY IF EXISTS "Users can delete their own message attachments" ON storage.objects;
CREATE POLICY "Users can delete their own message attachments"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'message-attachments'
  AND (storage.foldername(name))[2] IN (
    SELECT id::text FROM profiles WHERE user_id = auth.uid()
  )
);
-- Drop and recreate the policy without WITH CHECK (true)
-- PostgreSQL will use the USING clause for both read and write checks
DROP POLICY IF EXISTS "Recipients can mark messages as read" ON messages;

CREATE POLICY "Recipients can mark messages as read"
ON messages
FOR UPDATE
USING (
  -- User must be a participant in the conversation (but NOT the sender)
  EXISTS (
    SELECT 1 FROM conversations c
    WHERE c.id = messages.conversation_id
    AND auth.uid() IN (
      SELECT profiles.user_id FROM profiles WHERE profiles.id = c.builder_id
      UNION
      SELECT profiles.user_id FROM profiles WHERE profiles.id = c.subcontractor_id
    )
  )
  AND auth.uid() != (SELECT profiles.user_id FROM profiles WHERE profiles.id = messages.sender_id)
);
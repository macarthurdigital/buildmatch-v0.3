-- Drop the existing overly permissive update policy
DROP POLICY IF EXISTS "Users can update messages they sent" ON messages;

-- Create a restrictive update policy that only allows recipients to mark messages as read
-- This prevents message content from being modified after sending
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
)
WITH CHECK (
  -- Only allow updating read_at field by ensuring content/attachments remain unchanged
  -- This is enforced by trigger below
  true
);

-- Create a trigger function to ensure only read_at can be updated
CREATE OR REPLACE FUNCTION public.ensure_message_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Prevent any changes to content or attachments
  IF NEW.content != OLD.content THEN
    RAISE EXCEPTION 'Message content cannot be modified after sending';
  END IF;
  
  IF NEW.attachments IS DISTINCT FROM OLD.attachments THEN
    RAISE EXCEPTION 'Message attachments cannot be modified after sending';
  END IF;
  
  IF NEW.sender_id != OLD.sender_id THEN
    RAISE EXCEPTION 'Message sender cannot be changed';
  END IF;
  
  IF NEW.conversation_id != OLD.conversation_id THEN
    RAISE EXCEPTION 'Message conversation cannot be changed';
  END IF;
  
  IF NEW.created_at != OLD.created_at THEN
    RAISE EXCEPTION 'Message creation time cannot be changed';
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create the trigger
DROP TRIGGER IF EXISTS enforce_message_immutability ON messages;
CREATE TRIGGER enforce_message_immutability
BEFORE UPDATE ON messages
FOR EACH ROW
EXECUTE FUNCTION public.ensure_message_immutability();
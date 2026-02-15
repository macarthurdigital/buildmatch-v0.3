-- Add sender_name column to messages for site manager identification
ALTER TABLE public.messages ADD COLUMN sender_name text;

-- Add a comment explaining its purpose
COMMENT ON COLUMN public.messages.sender_name IS 'Display name of the sender, used when site managers send messages on behalf of the company';
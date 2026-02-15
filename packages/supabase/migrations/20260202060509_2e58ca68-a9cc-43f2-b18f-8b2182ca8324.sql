-- Add attachments column to support_messages table
ALTER TABLE public.support_messages 
ADD COLUMN attachments text[] DEFAULT '{}'::text[];
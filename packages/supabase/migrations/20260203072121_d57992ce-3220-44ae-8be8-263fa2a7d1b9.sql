-- Add company_documents column to profiles for builder attachments
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS company_documents text[] DEFAULT '{}';

-- Add attachments column to job_variations table
ALTER TABLE public.job_variations 
ADD COLUMN IF NOT EXISTS attachments text[] DEFAULT '{}';

-- Add comment for documentation
COMMENT ON COLUMN public.job_variations.attachments IS 'Array of storage URLs for supporting documents/photos';

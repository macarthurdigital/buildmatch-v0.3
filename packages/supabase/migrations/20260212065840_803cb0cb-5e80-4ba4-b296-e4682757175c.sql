
-- Drop the existing check constraint and add one that includes 'contract'
ALTER TABLE public.job_document_assignments DROP CONSTRAINT IF EXISTS job_document_assignments_document_type_check;
ALTER TABLE public.job_document_assignments ADD CONSTRAINT job_document_assignments_document_type_check CHECK (document_type IN ('plan', 'schedule', 'photo', 'invoice', 'contract'));

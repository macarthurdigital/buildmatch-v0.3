ALTER TABLE public.external_job_documents
ADD COLUMN IF NOT EXISTS external_time_log_id UUID REFERENCES public.external_time_logs(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_external_job_documents_external_time_log_id
  ON public.external_job_documents(external_time_log_id);

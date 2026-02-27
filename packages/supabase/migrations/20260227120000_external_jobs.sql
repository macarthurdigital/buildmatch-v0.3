-- Stage 1: External Jobs – Database and Storage
-- Tables: external_jobs, external_time_logs, external_job_documents, external_invoices
-- Storage: external-job-files bucket (private, path prefix = profile id)

-- ============================================================
-- 1. external_jobs
-- ============================================================
CREATE TABLE public.external_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  client_name TEXT,
  client_company TEXT,
  client_email TEXT,
  client_phone TEXT,
  client_address TEXT,
  trade_type public.trade_type,
  location TEXT,
  hourly_rate NUMERIC,
  contract_value NUMERIC,
  pricing_type TEXT DEFAULT 'lump_sum',
  start_date DATE,
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.external_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Subcontractors can manage own external jobs"
  ON public.external_jobs FOR ALL
  USING (subcontractor_id = public.get_my_profile_id())
  WITH CHECK (subcontractor_id = public.get_my_profile_id());

CREATE TRIGGER update_external_jobs_updated_at
  BEFORE UPDATE ON public.external_jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_external_jobs_subcontractor_id ON public.external_jobs(subcontractor_id);
CREATE INDEX idx_external_jobs_status ON public.external_jobs(status);

-- ============================================================
-- 2. external_time_logs
-- ============================================================
CREATE TABLE public.external_time_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  external_job_id UUID NOT NULL REFERENCES public.external_jobs(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  work_date DATE NOT NULL,
  hours_worked NUMERIC NOT NULL DEFAULT 0,
  workers_count INTEGER DEFAULT 1,
  total_amount NUMERIC,
  description TEXT,
  worker_details JSONB DEFAULT '[]',
  material_items JSONB DEFAULT '[]',
  materials_margin_applied NUMERIC DEFAULT 0,
  timesheet_url TEXT,
  attachment_urls TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.external_time_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Subcontractors can manage own external time logs"
  ON public.external_time_logs FOR ALL
  USING (subcontractor_id = public.get_my_profile_id())
  WITH CHECK (subcontractor_id = public.get_my_profile_id());

CREATE INDEX idx_external_time_logs_external_job_id ON public.external_time_logs(external_job_id);
CREATE INDEX idx_external_time_logs_subcontractor_id ON public.external_time_logs(subcontractor_id);
CREATE INDEX idx_external_time_logs_work_date ON public.external_time_logs(work_date);

-- ============================================================
-- 3. external_job_documents
-- ============================================================
CREATE TABLE public.external_job_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  external_job_id UUID NOT NULL REFERENCES public.external_jobs(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  file_size BIGINT,
  file_type TEXT,
  category TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.external_job_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Subcontractors can manage own external job documents"
  ON public.external_job_documents FOR ALL
  USING (subcontractor_id = public.get_my_profile_id())
  WITH CHECK (subcontractor_id = public.get_my_profile_id());

CREATE INDEX idx_external_job_documents_external_job_id ON public.external_job_documents(external_job_id);
CREATE INDEX idx_external_job_documents_subcontractor_id ON public.external_job_documents(subcontractor_id);

-- ============================================================
-- 4. external_invoices
-- Owner CRUD only; shared invoice read via Next.js API (service role)
-- ============================================================
CREATE TABLE public.external_invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  external_job_id UUID NOT NULL REFERENCES public.external_jobs(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  description TEXT,
  amount NUMERIC NOT NULL DEFAULT 0,
  gst_amount NUMERIC NOT NULL DEFAULT 0,
  total_inc_gst NUMERIC NOT NULL DEFAULT 0,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'draft',
  line_items JSONB DEFAULT '[]',
  share_token TEXT UNIQUE NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', ''),
  pdf_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.external_invoices ENABLE ROW LEVEL SECURITY;

-- Owner can do everything; no anon SELECT so shared link is only via API with service role
CREATE POLICY "Subcontractors can manage own external invoices"
  ON public.external_invoices FOR ALL
  USING (subcontractor_id = public.get_my_profile_id())
  WITH CHECK (subcontractor_id = public.get_my_profile_id());

CREATE UNIQUE INDEX idx_external_invoices_share_token ON public.external_invoices(share_token);
CREATE INDEX idx_external_invoices_external_job_id ON public.external_invoices(external_job_id);
CREATE INDEX idx_external_invoices_subcontractor_id ON public.external_invoices(subcontractor_id);

-- ============================================================
-- 5. Storage bucket: external-job-files (private)
-- Path prefix = profile id (subcontractor_id)
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('external-job-files', 'external-job-files', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Subcontractors can upload to own external job files"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'external-job-files'
    AND (storage.foldername(name))[1] = public.get_my_profile_id()::text
  );

CREATE POLICY "Subcontractors can select own external job files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'external-job-files'
    AND (storage.foldername(name))[1] = public.get_my_profile_id()::text
  );

CREATE POLICY "Subcontractors can update own external job files"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'external-job-files'
    AND (storage.foldername(name))[1] = public.get_my_profile_id()::text
  );

CREATE POLICY "Subcontractors can delete own external job files"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'external-job-files'
    AND (storage.foldername(name))[1] = public.get_my_profile_id()::text
  );

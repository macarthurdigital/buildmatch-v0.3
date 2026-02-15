-- Create project_invoices table for subcontractor-uploaded invoices
CREATE TABLE public.project_invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id),
  subcontractor_id UUID REFERENCES public.profiles(id),
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  invoice_number TEXT,
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create client_invoices table for builder-generated client invoices
CREATE TABLE public.client_invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.builder_projects(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  client_name TEXT,
  client_email TEXT,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  margin_percent NUMERIC NOT NULL DEFAULT 0,
  margin_amount NUMERIC NOT NULL DEFAULT 0,
  total NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID NOT NULL REFERENCES public.profiles(id)
);

-- Junction table linking client invoices to included subcontractor invoices
CREATE TABLE public.client_invoice_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_invoice_id UUID NOT NULL REFERENCES public.client_invoices(id) ON DELETE CASCADE,
  project_invoice_id UUID NOT NULL REFERENCES public.project_invoices(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(client_invoice_id, project_invoice_id)
);

-- Enable RLS
ALTER TABLE public.project_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_invoice_items ENABLE ROW LEVEL SECURITY;

-- RLS for project_invoices

-- Builders can view all invoices for their projects
CREATE POLICY "Builders can view project invoices"
  ON public.project_invoices FOR SELECT
  USING (
    project_id IN (
      SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()
    )
  );

-- Builders can insert invoices for their projects
CREATE POLICY "Builders can insert project invoices"
  ON public.project_invoices FOR INSERT
  WITH CHECK (
    project_id IN (
      SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()
    )
    AND uploaded_by = get_my_profile_id()
  );

-- Builders can delete invoices from their projects
CREATE POLICY "Builders can delete project invoices"
  ON public.project_invoices FOR DELETE
  USING (
    project_id IN (
      SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()
    )
  );

-- Subcontractors can view their own uploaded invoices
CREATE POLICY "Subcontractors can view own invoices"
  ON public.project_invoices FOR SELECT
  USING (uploaded_by = get_my_profile_id());

-- Subcontractors can upload invoices for jobs they're assigned to
CREATE POLICY "Subcontractors can insert invoices for their jobs"
  ON public.project_invoices FOR INSERT
  WITH CHECK (
    uploaded_by = get_my_profile_id()
    AND job_id IN (
      SELECT job_id FROM public.bids 
      WHERE subcontractor_id = get_my_profile_id() 
      AND status = 'accepted'
    )
  );

-- RLS for client_invoices (builder only)
CREATE POLICY "Builders can manage their client invoices"
  ON public.client_invoices FOR ALL
  USING (
    project_id IN (
      SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()
    )
  )
  WITH CHECK (
    project_id IN (
      SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()
    )
  );

-- RLS for client_invoice_items (builder only)
CREATE POLICY "Builders can manage client invoice items"
  ON public.client_invoice_items FOR ALL
  USING (
    client_invoice_id IN (
      SELECT id FROM public.client_invoices WHERE project_id IN (
        SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()
      )
    )
  )
  WITH CHECK (
    client_invoice_id IN (
      SELECT id FROM public.client_invoices WHERE project_id IN (
        SELECT id FROM public.builder_projects WHERE builder_id = get_my_profile_id()
      )
    )
  );

-- Create storage bucket for project invoices
INSERT INTO storage.buckets (id, name, public) VALUES ('project-invoices', 'project-invoices', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for project-invoices bucket
CREATE POLICY "Builders can upload project invoices"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'project-invoices' 
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.builder_projects WHERE builder_id = get_my_profile_id()
    )
  );

CREATE POLICY "Builders can view project invoices"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'project-invoices'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.builder_projects WHERE builder_id = get_my_profile_id()
    )
  );

CREATE POLICY "Builders can delete project invoices"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'project-invoices'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.builder_projects WHERE builder_id = get_my_profile_id()
    )
  );

-- Subcontractors can upload to projects where they have accepted jobs
CREATE POLICY "Subcontractors can upload invoices"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'project-invoices'
    AND (storage.foldername(name))[1] IN (
      SELECT bp.id::text FROM public.builder_projects bp
      JOIN public.jobs j ON j.project_id = bp.id
      JOIN public.bids b ON b.job_id = j.id
      WHERE b.subcontractor_id = get_my_profile_id() AND b.status = 'accepted'
    )
  );

-- Subcontractors can view their uploaded invoices
CREATE POLICY "Subcontractors can view own uploaded invoices"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'project-invoices'
    AND auth.uid()::text = (storage.foldername(name))[2]
  );
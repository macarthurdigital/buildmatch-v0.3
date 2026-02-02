-- Site Visit Requests table
CREATE TABLE public.site_visit_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  proposed_dates DATE[] NOT NULL,
  accepted_date DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'completed')),
  builder_notes TEXT,
  subcontractor_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(job_id, subcontractor_id)
);

-- Enable RLS
ALTER TABLE public.site_visit_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies for site_visit_requests
CREATE POLICY "Subcontractors can insert visit requests"
ON public.site_visit_requests FOR INSERT
WITH CHECK (subcontractor_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid() AND role = 'subcontractor'
));

CREATE POLICY "Subcontractors can view own visit requests"
ON public.site_visit_requests FOR SELECT
USING (subcontractor_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
));

CREATE POLICY "Subcontractors can update own pending requests"
ON public.site_visit_requests FOR UPDATE
USING (subcontractor_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
) AND status = 'pending');

CREATE POLICY "Subcontractors can delete own pending requests"
ON public.site_visit_requests FOR DELETE
USING (subcontractor_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
) AND status = 'pending');

CREATE POLICY "Builders can view visit requests for their jobs"
ON public.site_visit_requests FOR SELECT
USING (job_id IN (
  SELECT id FROM jobs WHERE builder_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
));

CREATE POLICY "Builders can update visit requests for their jobs"
ON public.site_visit_requests FOR UPDATE
USING (job_id IN (
  SELECT id FROM jobs WHERE builder_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
));

-- Add pricing_type to bids table for hourly vs fixed
ALTER TABLE public.bids ADD COLUMN pricing_type TEXT NOT NULL DEFAULT 'fixed' CHECK (pricing_type IN ('fixed', 'hourly'));
ALTER TABLE public.bids ADD COLUMN hourly_rate NUMERIC;
ALTER TABLE public.bids ADD COLUMN estimated_hours NUMERIC;

-- Time logs table for hourly jobs
CREATE TABLE public.time_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bid_id UUID NOT NULL REFERENCES public.bids(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hours_worked NUMERIC NOT NULL,
  work_date DATE NOT NULL,
  description TEXT,
  timesheet_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.time_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for time_logs
CREATE POLICY "Subcontractors can insert time logs for accepted bids"
ON public.time_logs FOR INSERT
WITH CHECK (
  subcontractor_id IN (SELECT id FROM profiles WHERE user_id = auth.uid())
  AND bid_id IN (SELECT id FROM bids WHERE status = 'accepted' AND pricing_type = 'hourly')
);

CREATE POLICY "Subcontractors can view own time logs"
ON public.time_logs FOR SELECT
USING (subcontractor_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
));

CREATE POLICY "Subcontractors can update own pending time logs"
ON public.time_logs FOR UPDATE
USING (subcontractor_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
) AND status = 'pending');

CREATE POLICY "Subcontractors can delete own pending time logs"
ON public.time_logs FOR DELETE
USING (subcontractor_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
) AND status = 'pending');

CREATE POLICY "Builders can view time logs for their jobs"
ON public.time_logs FOR SELECT
USING (job_id IN (
  SELECT id FROM jobs WHERE builder_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
));

CREATE POLICY "Builders can update time logs for their jobs"
ON public.time_logs FOR UPDATE
USING (job_id IN (
  SELECT id FROM jobs WHERE builder_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
));

-- Update trigger for site_visit_requests
CREATE TRIGGER update_site_visit_requests_updated_at
BEFORE UPDATE ON public.site_visit_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Update trigger for time_logs
CREATE TRIGGER update_time_logs_updated_at
BEFORE UPDATE ON public.time_logs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
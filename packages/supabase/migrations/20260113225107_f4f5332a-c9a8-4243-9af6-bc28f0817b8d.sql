-- Create job milestones table
CREATE TABLE public.job_milestones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  amount NUMERIC NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'requested', 'approved', 'paid')),
  requested_at TIMESTAMP WITH TIME ZONE,
  approved_at TIMESTAMP WITH TIME ZONE,
  paid_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.job_milestones ENABLE ROW LEVEL SECURITY;

-- Builders can view milestones for their jobs
CREATE POLICY "Builders can view milestones for their jobs"
ON public.job_milestones
FOR SELECT
USING (
  job_id IN (
    SELECT id FROM jobs WHERE builder_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Subcontractors can view milestones for jobs they have accepted bids on
CREATE POLICY "Subcontractors can view milestones for their jobs"
ON public.job_milestones
FOR SELECT
USING (
  job_id IN (
    SELECT job_id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
    AND status = 'accepted'
  )
);

-- Builders can insert milestones for their jobs
CREATE POLICY "Builders can insert milestones"
ON public.job_milestones
FOR INSERT
WITH CHECK (
  job_id IN (
    SELECT id FROM jobs WHERE builder_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Builders can update milestones for their jobs (approve payments)
CREATE POLICY "Builders can update milestones"
ON public.job_milestones
FOR UPDATE
USING (
  job_id IN (
    SELECT id FROM jobs WHERE builder_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Subcontractors can update milestones to request payment
CREATE POLICY "Subcontractors can request milestone payment"
ON public.job_milestones
FOR UPDATE
USING (
  job_id IN (
    SELECT job_id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
    AND status = 'accepted'
  )
);

-- Builders can delete milestones (only pending ones)
CREATE POLICY "Builders can delete pending milestones"
ON public.job_milestones
FOR DELETE
USING (
  status = 'pending' AND
  job_id IN (
    SELECT id FROM jobs WHERE builder_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Create trigger for updated_at
CREATE TRIGGER update_job_milestones_updated_at
BEFORE UPDATE ON public.job_milestones
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
-- Create job variations table for change orders
CREATE TABLE public.job_variations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES public.profiles(id),
  variation_type TEXT NOT NULL CHECK (variation_type IN ('scope_increase', 'scope_decrease', 'timeline_extension', 'timeline_reduction', 'material_change', 'other')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_change NUMERIC NOT NULL DEFAULT 0, -- positive for increase, negative for decrease
  days_change INTEGER DEFAULT 0, -- positive for extension, negative for reduction
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  review_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create audit trail table for variation history
CREATE TABLE public.job_variation_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  variation_id UUID NOT NULL REFERENCES public.job_variations(id) ON DELETE CASCADE,
  action TEXT NOT NULL, -- 'created', 'approved', 'rejected', 'withdrawn', 'updated'
  performed_by UUID NOT NULL REFERENCES public.profiles(id),
  old_values JSONB,
  new_values JSONB,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.job_variations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_variation_history ENABLE ROW LEVEL SECURITY;

-- RLS policies for job_variations
-- Builders can view variations on their jobs
CREATE POLICY "Builders can view variations on their jobs"
ON public.job_variations FOR SELECT
USING (job_id IN (
  SELECT id FROM jobs WHERE builder_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
));

-- Subcontractors can view variations on jobs they have accepted bids for
CREATE POLICY "Subcontractors can view variations on their jobs"
ON public.job_variations FOR SELECT
USING (job_id IN (
  SELECT job_id FROM bids 
  WHERE subcontractor_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  ) AND status = 'accepted'
));

-- Builders can create variations on their jobs
CREATE POLICY "Builders can create variations on their jobs"
ON public.job_variations FOR INSERT
WITH CHECK (
  job_id IN (
    SELECT id FROM jobs WHERE builder_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  ) AND
  requested_by IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
);

-- Subcontractors can create variations on jobs they have accepted bids for
CREATE POLICY "Subcontractors can create variations on their jobs"
ON public.job_variations FOR INSERT
WITH CHECK (
  job_id IN (
    SELECT job_id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) AND status = 'accepted'
  ) AND
  requested_by IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
);

-- Builders can update variations on their jobs (for approval/rejection)
CREATE POLICY "Builders can update variations on their jobs"
ON public.job_variations FOR UPDATE
USING (job_id IN (
  SELECT id FROM jobs WHERE builder_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
));

-- Subcontractors can update their own pending variations (withdraw) or approve builder variations
CREATE POLICY "Subcontractors can update variations"
ON public.job_variations FOR UPDATE
USING (
  job_id IN (
    SELECT job_id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) AND status = 'accepted'
  )
);

-- RLS policies for job_variation_history
CREATE POLICY "Builders can view variation history on their jobs"
ON public.job_variation_history FOR SELECT
USING (variation_id IN (
  SELECT id FROM job_variations WHERE job_id IN (
    SELECT id FROM jobs WHERE builder_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
));

CREATE POLICY "Subcontractors can view variation history on their jobs"
ON public.job_variation_history FOR SELECT
USING (variation_id IN (
  SELECT id FROM job_variations WHERE job_id IN (
    SELECT job_id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ) AND status = 'accepted'
  )
));

CREATE POLICY "Users can insert history for their variations"
ON public.job_variation_history FOR INSERT
WITH CHECK (
  performed_by IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  )
);

-- Create trigger to update updated_at
CREATE TRIGGER update_job_variations_updated_at
BEFORE UPDATE ON public.job_variations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to automatically log variation history
CREATE OR REPLACE FUNCTION public.log_variation_change()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.job_variation_history (variation_id, action, performed_by, new_values)
    VALUES (NEW.id, 'created', NEW.requested_by, to_jsonb(NEW));
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status != NEW.status THEN
      INSERT INTO public.job_variation_history (variation_id, action, performed_by, old_values, new_values, notes)
      VALUES (
        NEW.id,
        CASE 
          WHEN NEW.status = 'approved' THEN 'approved'
          WHEN NEW.status = 'rejected' THEN 'rejected'
          WHEN NEW.status = 'withdrawn' THEN 'withdrawn'
          ELSE 'updated'
        END,
        COALESCE(NEW.reviewed_by, NEW.requested_by),
        to_jsonb(OLD),
        to_jsonb(NEW),
        NEW.review_notes
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for automatic history logging
CREATE TRIGGER log_variation_changes
AFTER INSERT OR UPDATE ON public.job_variations
FOR EACH ROW
EXECUTE FUNCTION public.log_variation_change();

-- Add original_amount column to jobs for tracking baseline
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS original_budget_max NUMERIC;
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS variation_total NUMERIC DEFAULT 0;
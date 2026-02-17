
-- Create subcontractor_capacity table
CREATE TABLE public.subcontractor_capacity (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.profiles(id),
  trade trade_type NOT NULL,
  service_area TEXT NOT NULL,
  state TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  preferred_job_size TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.subcontractor_capacity ENABLE ROW LEVEL SECURITY;

-- Subcontractors can manage their own capacity entries
CREATE POLICY "Subcontractors can view own capacity"
  ON public.subcontractor_capacity FOR SELECT
  USING (profile_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Subcontractors can insert own capacity"
  ON public.subcontractor_capacity FOR INSERT
  WITH CHECK (profile_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Subcontractors can update own capacity"
  ON public.subcontractor_capacity FOR UPDATE
  USING (profile_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid()));

CREATE POLICY "Subcontractors can delete own capacity"
  ON public.subcontractor_capacity FOR DELETE
  USING (profile_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid()));

-- Builders can view non-expired capacity entries (for matching)
CREATE POLICY "Builders can view active capacity"
  ON public.subcontractor_capacity FOR SELECT
  USING (
    end_date >= CURRENT_DATE
    AND EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.role = 'builder'
    )
  );

-- Trigger for updated_at
CREATE TRIGGER update_subcontractor_capacity_updated_at
  BEFORE UPDATE ON public.subcontractor_capacity
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

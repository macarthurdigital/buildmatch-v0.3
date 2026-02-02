-- Create bid_milestones table to store proposed milestones with bids
CREATE TABLE public.bid_milestones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bid_id UUID NOT NULL REFERENCES public.bids(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  amount NUMERIC NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.bid_milestones ENABLE ROW LEVEL SECURITY;

-- Subcontractors can insert milestones for their own bids
CREATE POLICY "Subcontractors can insert milestones for own bids"
ON public.bid_milestones
FOR INSERT
WITH CHECK (
  bid_id IN (
    SELECT id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Subcontractors can update milestones for their pending bids
CREATE POLICY "Subcontractors can update milestones for pending bids"
ON public.bid_milestones
FOR UPDATE
USING (
  bid_id IN (
    SELECT id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
    AND status = 'pending'
  )
);

-- Subcontractors can delete milestones for their pending bids
CREATE POLICY "Subcontractors can delete milestones for pending bids"
ON public.bid_milestones
FOR DELETE
USING (
  bid_id IN (
    SELECT id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
    AND status = 'pending'
  )
);

-- Subcontractors can view their own bid milestones
CREATE POLICY "Subcontractors can view own bid milestones"
ON public.bid_milestones
FOR SELECT
USING (
  bid_id IN (
    SELECT id FROM bids 
    WHERE subcontractor_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Builders can view milestones for bids on their jobs
CREATE POLICY "Builders can view bid milestones for their jobs"
ON public.bid_milestones
FOR SELECT
USING (
  bid_id IN (
    SELECT b.id FROM bids b
    JOIN jobs j ON b.job_id = j.id
    WHERE j.builder_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  )
);

-- Create index for faster lookups
CREATE INDEX idx_bid_milestones_bid_id ON public.bid_milestones(bid_id);
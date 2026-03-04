-- Add workers_available to subcontractor_capacity (how many people the subcontractor has available)
ALTER TABLE public.subcontractor_capacity
  ADD COLUMN IF NOT EXISTS workers_available INTEGER NULL;

-- Add exclusions field to bids table for tender comparison
ALTER TABLE public.bids ADD COLUMN IF NOT EXISTS exclusions text;

-- Add inclusions field for completeness  
ALTER TABLE public.bids ADD COLUMN IF NOT EXISTS inclusions text;
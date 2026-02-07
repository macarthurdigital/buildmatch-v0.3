-- Add scope columns to bids for tender comparison (inclusions/exclusions)
ALTER TABLE public.bids ADD COLUMN IF NOT EXISTS exclusions TEXT;
ALTER TABLE public.bids ADD COLUMN IF NOT EXISTS inclusions TEXT;

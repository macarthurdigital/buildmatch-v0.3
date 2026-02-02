-- Add new fields to subcontractor_profiles for business details
ALTER TABLE public.subcontractor_profiles
ADD COLUMN business_address text,
ADD COLUMN website text;

-- Create bank_details table for subcontractor payment info
CREATE TABLE public.bank_details (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id uuid NOT NULL UNIQUE,
  account_name text NOT NULL,
  bsb text NOT NULL,
  account_number text NOT NULL,
  bank_name text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.bank_details ENABLE ROW LEVEL SECURITY;

-- Only subcontractors can manage their own bank details
CREATE POLICY "Subcontractors can view own bank details"
ON public.bank_details
FOR SELECT
USING (profile_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
));

CREATE POLICY "Subcontractors can insert own bank details"
ON public.bank_details
FOR INSERT
WITH CHECK (profile_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid() AND role = 'subcontractor'
));

CREATE POLICY "Subcontractors can update own bank details"
ON public.bank_details
FOR UPDATE
USING (profile_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
));

-- Add trigger for updated_at
CREATE TRIGGER update_bank_details_updated_at
BEFORE UPDATE ON public.bank_details
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
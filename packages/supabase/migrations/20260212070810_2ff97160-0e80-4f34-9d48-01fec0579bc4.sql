
-- Add quote validity and IP tracking to bids
ALTER TABLE public.bids
  ADD COLUMN IF NOT EXISTS quote_validity_days integer DEFAULT 30,
  ADD COLUMN IF NOT EXISTS submission_ip_address text;

-- Add insurance fields to subcontractor_profiles
ALTER TABLE public.subcontractor_profiles
  ADD COLUMN IF NOT EXISTS insurance_public_liability boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS insurance_workers_comp boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS insurance_policy_number text,
  ADD COLUMN IF NOT EXISTS insurance_public_liability_url text,
  ADD COLUMN IF NOT EXISTS insurance_workers_comp_url text;

-- Add per-bid insurance override fields
ALTER TABLE public.bids
  ADD COLUMN IF NOT EXISTS bid_insurance_public_liability boolean,
  ADD COLUMN IF NOT EXISTS bid_insurance_workers_comp boolean,
  ADD COLUMN IF NOT EXISTS bid_insurance_notes text;

-- Add IP address tracking for bid acceptance (builder side)
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS acceptance_ip_address text;

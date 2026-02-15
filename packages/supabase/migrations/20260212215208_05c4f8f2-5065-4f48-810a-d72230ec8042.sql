
-- Add Professional Indemnity Insurance fields to subcontractor_profiles
ALTER TABLE public.subcontractor_profiles
ADD COLUMN IF NOT EXISTS pi_insurance_provider text,
ADD COLUMN IF NOT EXISTS pi_insurance_policy_number text,
ADD COLUMN IF NOT EXISTS pi_insurance_expiry text,
ADD COLUMN IF NOT EXISTS pi_insurance_held boolean NOT NULL DEFAULT false;

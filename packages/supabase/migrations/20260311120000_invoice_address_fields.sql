-- Add company address to profiles (for builder tax invoice letterhead)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS company_address text;

COMMENT ON COLUMN public.profiles.company_address IS 'Business/company address for tax invoices and letterhead';

-- Add builder company address to client_invoices (denormalised at create time, like builder_abn)
ALTER TABLE public.client_invoices
ADD COLUMN IF NOT EXISTS builder_company_address text;

COMMENT ON COLUMN public.client_invoices.builder_company_address IS 'Builder company address at time of invoice (for shared invoice view)';

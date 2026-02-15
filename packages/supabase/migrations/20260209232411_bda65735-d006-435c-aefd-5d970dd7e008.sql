-- Add company logo URL to client invoices for per-invoice storage
ALTER TABLE public.client_invoices ADD COLUMN IF NOT EXISTS company_logo_url text;
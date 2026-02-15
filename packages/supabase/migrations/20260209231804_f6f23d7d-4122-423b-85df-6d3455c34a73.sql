-- Add payment details columns to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS payment_bsb text,
ADD COLUMN IF NOT EXISTS payment_account_number text,
ADD COLUMN IF NOT EXISTS payment_account_name text,
ADD COLUMN IF NOT EXISTS payment_instructions text;

-- Add per-invoice payment detail overrides to client_invoices
ALTER TABLE public.client_invoices
ADD COLUMN IF NOT EXISTS payment_bsb text,
ADD COLUMN IF NOT EXISTS payment_account_number text,
ADD COLUMN IF NOT EXISTS payment_account_name text,
ADD COLUMN IF NOT EXISTS payment_instructions text,
ADD COLUMN IF NOT EXISTS builder_abn text;
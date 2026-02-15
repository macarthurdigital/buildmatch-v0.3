-- Add company logo URL to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS company_logo_url text;
-- Add stripe_customer_id column to profiles table
-- This column stores the Stripe Customer ID for builders to enable payment method management

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;

COMMENT ON COLUMN public.profiles.stripe_customer_id IS 'Stripe Customer ID for builders. Used to manage payment methods and process payments.';

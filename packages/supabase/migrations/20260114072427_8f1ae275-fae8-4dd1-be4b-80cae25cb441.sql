-- Drop the bank_details table since Stripe handles payment information securely
-- We should never store sensitive banking details directly
DROP TABLE IF EXISTS public.bank_details;
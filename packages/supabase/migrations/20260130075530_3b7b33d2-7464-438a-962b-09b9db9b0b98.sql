-- Fix security warning: Add search_path to calculate_payment_rating function
CREATE OR REPLACE FUNCTION public.calculate_payment_rating(days_to_approve integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN days_to_approve <= 7 THEN 5
    WHEN days_to_approve <= 14 THEN 4
    WHEN days_to_approve <= 30 THEN 3
    ELSE 2
  END;
$$;
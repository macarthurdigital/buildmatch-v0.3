-- Add UPDATE policy for referrals table - only admins can modify payment/completion status
CREATE POLICY "Admins can update referrals"
ON public.referrals
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

-- Add a comment explaining the security model
COMMENT ON TABLE public.referrals IS 'Referral tracking table. Users can create and view their own referrals. Only admins can update status/payment fields. Referee linking is handled via service role during signup.';
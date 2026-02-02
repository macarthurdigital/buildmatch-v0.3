-- Function to check if user can create more referrals (limit: 10 per day)
CREATE OR REPLACE FUNCTION public.can_create_referral(user_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COUNT(*) < 10
  FROM referrals
  WHERE referrer_id = user_profile_id
    AND created_at > now() - interval '24 hours';
$$;

-- Drop existing insert policy if it exists and recreate with rate limiting
DROP POLICY IF EXISTS "Users can create referrals" ON referrals;

CREATE POLICY "Users can create referrals with rate limit"
ON referrals
FOR INSERT
WITH CHECK (
  referrer_id = public.get_my_profile_id()
  AND public.can_create_referral(referrer_id)
);
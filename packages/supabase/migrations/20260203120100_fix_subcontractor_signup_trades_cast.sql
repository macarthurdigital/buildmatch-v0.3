-- Cast trades to trade_type[] in create_subcontractor_profile_on_signup

CREATE OR REPLACE FUNCTION public.create_subcontractor_profile_on_signup(
  p_user_id uuid,
  p_profile_id uuid,
  p_trades text[] DEFAULT '{}',
  p_years_experience int DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'User does not exist';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_profile_id AND user_id = p_user_id
    AND created_at > NOW() - INTERVAL '15 minutes'
  ) THEN
    RAISE EXCEPTION 'Invalid or expired profile for signup';
  END IF;
  INSERT INTO public.subcontractor_profiles (profile_id, trades, years_experience)
  VALUES (p_profile_id, p_trades::public.trade_type[], p_years_experience);
END;
$$;

-- Fix subcontractor signup: create subcontractor_profiles row via SECURITY DEFINER
-- so it works when the client does not yet have table-level INSERT (e.g. anon or session not established).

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
  -- User must exist in auth
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'User does not exist';
  END IF;
  -- Profile must exist, belong to this user, and be recently created (signup window)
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

GRANT EXECUTE ON FUNCTION public.create_subcontractor_profile_on_signup TO authenticated, anon;

COMMENT ON FUNCTION public.create_subcontractor_profile_on_signup IS 'Creates subcontractor_profiles row during signup. SECURITY DEFINER so it works before session is fully established.';

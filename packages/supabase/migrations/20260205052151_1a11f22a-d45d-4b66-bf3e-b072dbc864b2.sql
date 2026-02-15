-- Add claim token to invites for direct account creation flow
ALTER TABLE public.builder_company_invites 
ADD COLUMN IF NOT EXISTS claim_token uuid DEFAULT gen_random_uuid() UNIQUE;

-- Create a function to claim invite and create the site manager account
CREATE OR REPLACE FUNCTION public.claim_builder_company_invite(
  p_claim_token uuid,
  p_full_name text,
  p_password text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_invite record;
  v_user_id uuid;
  v_profile_id uuid;
BEGIN
  -- Get the invite by claim token
  SELECT * INTO v_invite
  FROM public.builder_company_invites
  WHERE claim_token = p_claim_token
  LIMIT 1;

  IF v_invite IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Invalid invite link');
  END IF;

  IF v_invite.status != 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'This invite has already been used or is no longer valid');
  END IF;

  IF v_invite.expires_at <= now() THEN
    UPDATE public.builder_company_invites
    SET status = 'expired'
    WHERE id = v_invite.id;

    RETURN json_build_object('success', false, 'error', 'This invite has expired. Please ask your company admin for a new one.');
  END IF;

  -- Check if email already has an account
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = lower(v_invite.invited_email)
  LIMIT 1;

  IF v_user_id IS NOT NULL THEN
    RETURN json_build_object('success', false, 'error', 'An account with this email already exists. Please log in and use the invite code instead.');
  END IF;

  -- Create auth user using admin API (this function is SECURITY DEFINER)
  -- Note: The actual user creation will be done via edge function since we can't call auth.admin from SQL
  -- This function validates the invite and returns the data needed for the edge function to proceed
  
  RETURN json_build_object(
    'success', true,
    'invite_id', v_invite.id,
    'company_id', v_invite.company_id,
    'invited_email', v_invite.invited_email,
    'role', v_invite.role,
    'validated', true
  );
END;
$$;

-- Create function to complete the invite claim after user is created
CREATE OR REPLACE FUNCTION public.complete_builder_company_invite_claim(
  p_invite_id uuid,
  p_profile_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_invite record;
BEGIN
  SELECT * INTO v_invite
  FROM public.builder_company_invites
  WHERE id = p_invite_id AND status = 'pending'
  LIMIT 1;

  IF v_invite IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Invite not found or already claimed');
  END IF;

  -- Create membership with active status (no approval needed for invited site managers)
  INSERT INTO public.builder_company_memberships (company_id, profile_id, role, status)
  VALUES (v_invite.company_id, p_profile_id, v_invite.role, 'active');

  -- Mark invite as accepted
  UPDATE public.builder_company_invites
  SET status = 'accepted', 
      accepted_at = now(), 
      accepted_by_profile_id = p_profile_id
  WHERE id = p_invite_id;

  RETURN json_build_object('success', true, 'company_id', v_invite.company_id);
END;
$$;
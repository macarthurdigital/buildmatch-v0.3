-- Fix referral signup logic to use UPDATE instead of INSERT
-- This prevents unique constraint violations when referrer has already visited /referrals
-- and ensures single source of truth (trigger only, not RPC + trigger)

-- 1) Update process_referral_signup() trigger function to UPDATE existing referral row
-- Links referee to existing referral row (created when referrer visited /referrals).
-- One row per code; update avoids unique violation.
CREATE OR REPLACE FUNCTION public.process_referral_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.referred_by IS NOT NULL AND NEW.referred_by != '' THEN
    -- Update existing referral row (placeholder created when referrer visited /referrals)
    -- Only update if referee_id is NULL to avoid overwriting existing referrals
    UPDATE public.referrals
    SET referee_id = NEW.id,
        referee_email = NEW.email,
        status = 'signed_up',
        reward_amount = 0
    WHERE referral_code = NEW.referred_by
      AND referee_id IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

-- 2) Update create_profile_on_signup() RPC to remove referral handling
-- Referral linking is handled by trigger on_profile_created_process_referral.
CREATE OR REPLACE FUNCTION public.create_profile_on_signup(
    p_user_id UUID,
    p_role TEXT, -- 'builder' or 'subcontractor' (admin handled via user_roles only)
    p_email TEXT,
    p_full_name TEXT,
    p_phone TEXT DEFAULT NULL,
    p_company_name TEXT DEFAULT NULL,
    p_abn TEXT DEFAULT NULL,
    p_builder_license_number TEXT DEFAULT NULL,
    p_application_status TEXT DEFAULT 'pending',
    p_referred_by TEXT DEFAULT NULL,
    p_trades public.trade_type[] DEFAULT NULL,
    p_years_experience INTEGER DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_profile_id UUID;
BEGIN
    -- Check if profile already exists
    SELECT id INTO v_profile_id
    FROM public.profiles
    WHERE user_id = p_user_id;

    IF v_profile_id IS NOT NULL THEN
        RAISE EXCEPTION 'Profile already exists for this user';
    END IF;

    -- Validate role and convert to user_role enum
    IF p_role NOT IN ('builder', 'subcontractor') THEN
        RAISE EXCEPTION 'Invalid role. Must be builder or subcontractor';
    END IF;

    -- Insert into profiles table
    INSERT INTO public.profiles (
        user_id,
        role,
        full_name,
        email,
        phone,
        company_name,
        abn,
        builder_license_number,
        referred_by,
        application_status
    ) VALUES (
        p_user_id,
        p_role::public.user_role,
        p_full_name,
        p_email,
        p_phone,
        p_company_name,
        p_abn,
        p_builder_license_number,
        p_referred_by,
        p_application_status
    )
    RETURNING id INTO v_profile_id;

    -- Insert into user_roles table (map to app_role enum)
    INSERT INTO public.user_roles (user_id, role)
    VALUES (
        p_user_id,
        CASE 
            WHEN p_role = 'admin' THEN 'admin'::public.app_role
            ELSE 'user'::public.app_role
        END
    )
    ON CONFLICT (user_id, role) DO NOTHING;

    -- If role is subcontractor and trades provided, create subcontractor_profiles entry
    IF p_role = 'subcontractor' AND p_trades IS NOT NULL AND array_length(p_trades, 1) > 0 THEN
        INSERT INTO public.subcontractor_profiles (
            profile_id,
            trades,
            years_experience
        ) VALUES (
            v_profile_id,
            p_trades,
            p_years_experience
        );
    END IF;

    -- Referral linking is handled by trigger on_profile_created_process_referral
    -- No need to handle referrals here to avoid duplicate logic

    RETURN v_profile_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.create_profile_on_signup TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_profile_on_signup TO anon;

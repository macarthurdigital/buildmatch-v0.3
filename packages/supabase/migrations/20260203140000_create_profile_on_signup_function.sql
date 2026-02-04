-- Create function to handle profile creation during signup
-- This function bypasses RLS using SECURITY DEFINER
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
    v_referrer_profile_id UUID;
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

    -- Handle referral if provided
    IF p_referred_by IS NOT NULL AND p_referred_by != '' THEN
        -- Find the referrer by their referral_code
        SELECT referrer_id INTO v_referrer_profile_id
        FROM public.referrals
        WHERE referral_code = p_referred_by
        LIMIT 1;

        -- If referrer found, create a referral record
        IF v_referrer_profile_id IS NOT NULL THEN
            INSERT INTO public.referrals (
                referrer_id,
                referral_code,
                referee_id,
                referee_email,
                status
            ) VALUES (
                v_referrer_profile_id,
                p_referred_by,
                v_profile_id,
                p_email,
                'signed_up'
            )
            ON CONFLICT DO NOTHING;
        END IF;
    END IF;

    RETURN v_profile_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.create_profile_on_signup TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_profile_on_signup TO anon;

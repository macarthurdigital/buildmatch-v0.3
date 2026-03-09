CREATE OR REPLACE FUNCTION public.create_profile_on_signup(
    p_user_id UUID,
    p_role TEXT,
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
    SELECT id INTO v_profile_id
    FROM public.profiles
    WHERE user_id = p_user_id;

    IF v_profile_id IS NOT NULL THEN
        RAISE EXCEPTION 'Profile already exists for this user';
    END IF;

    IF p_role NOT IN ('builder', 'subcontractor') THEN
        RAISE EXCEPTION 'Invalid role. Must be builder or subcontractor';
    END IF;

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
        application_status,
        trial_started_at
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
        p_application_status,
        CASE
            WHEN p_role = 'builder' AND p_application_status = 'approved' THEN now()
            ELSE null
        END
    )
    RETURNING id INTO v_profile_id;

    INSERT INTO public.user_roles (user_id, role)
    VALUES (
        p_user_id,
        CASE
            WHEN p_role = 'admin' THEN 'admin'::public.app_role
            ELSE 'user'::public.app_role
        END
    )
    ON CONFLICT (user_id, role) DO NOTHING;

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

    RETURN v_profile_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_profile_on_signup TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_profile_on_signup TO anon;

CREATE OR REPLACE FUNCTION public.set_builder_trial_started_at_on_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT'
       AND NEW.role = 'builder'
       AND NEW.application_status = 'approved'
       AND NEW.trial_started_at IS NULL THEN
        NEW.trial_started_at := now();
    ELSIF TG_OP = 'UPDATE'
       AND NEW.role = 'builder'
       AND NEW.application_status = 'approved'
       AND OLD.application_status IS DISTINCT FROM 'approved'
       AND NEW.trial_started_at IS NULL THEN
        NEW.trial_started_at := now();
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_builder_trial_started_at_on_approval ON public.profiles;

CREATE TRIGGER set_builder_trial_started_at_on_approval
BEFORE INSERT OR UPDATE OF application_status ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.set_builder_trial_started_at_on_approval();

UPDATE public.profiles
SET trial_started_at = now()
WHERE role = 'builder'
  AND application_status = 'approved';

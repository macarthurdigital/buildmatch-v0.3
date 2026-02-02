-- Referral/commission + builder profile fields

-- 1) Extend profiles with builder license + bio + one-time commission discount marker
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS builder_license_number text;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS bio text;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS next_commission_discount_multiplier numeric;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS next_commission_discount_reason text;

-- 2) Grant referral rewards on first job completion
-- - If referee is subcontractor: referrer gets next_commission_discount_multiplier = 0.5
-- - If referee is builder: referrer gets 1 month premium (subscription row)

CREATE OR REPLACE FUNCTION public.grant_referral_reward(p_referrer_id uuid, p_referee_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer record;
  v_referee record;
  v_now timestamptz := now();
  v_start timestamptz;
  v_end timestamptz;
BEGIN
  SELECT * INTO v_referrer FROM public.profiles WHERE id = p_referrer_id;
  SELECT * INTO v_referee FROM public.profiles WHERE id = p_referee_id;

  IF v_referrer IS NULL OR v_referee IS NULL THEN
    RETURN;
  END IF;

  -- Subcontractor referee => commission discount for referrer (regardless of referrer role)
  IF v_referee.role = 'subcontractor' THEN
    UPDATE public.profiles
    SET next_commission_discount_multiplier = 0.5,
        next_commission_discount_reason = 'referral'
    WHERE id = v_referrer.id;
    RETURN;
  END IF;

  -- Builder referee => 1 month premium for referrer IF referrer is builder
  IF v_referee.role = 'builder' AND v_referrer.role = 'builder' THEN
    -- Extend from existing active premium end date if any, else start now
    SELECT
      CASE
        WHEN s.current_period_end IS NOT NULL AND s.current_period_end > v_now THEN s.current_period_end
        ELSE v_now
      END
    INTO v_start
    FROM public.subscriptions s
    WHERE s.profile_id = v_referrer.id
      AND s.status = 'active'
      AND s.plan_type = 'premium'
      AND s.current_period_end > v_now
    ORDER BY s.current_period_end DESC
    LIMIT 1;

    v_start := COALESCE(v_start, v_now);
    v_end := v_start + interval '1 month';

    INSERT INTO public.subscriptions (
      profile_id,
      plan_type,
      status,
      current_period_start,
      current_period_end,
      stripe_customer_id,
      stripe_subscription_id
    ) VALUES (
      v_referrer.id,
      'premium',
      'active',
      v_start,
      v_end,
      NULL,
      NULL
    );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_referral_on_job_completion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referral record;
  v_subcontractor_id uuid;
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    -- Builder completion check (builder who posted the job)
    FOR v_referral IN
      SELECT *
      FROM public.referrals
      WHERE referee_id = NEW.builder_id
        AND status = 'signed_up'
        AND completed_at IS NULL
    LOOP
      UPDATE public.referrals
      SET status = 'completed', completed_at = now()
      WHERE id = v_referral.id;

      PERFORM public.grant_referral_reward(v_referral.referrer_id, v_referral.referee_id);
    END LOOP;

    -- Subcontractor completion check (accepted subcontractor)
    SELECT b.subcontractor_id INTO v_subcontractor_id
    FROM public.bids b
    WHERE b.job_id = NEW.id AND b.status = 'accepted'
    LIMIT 1;

    IF v_subcontractor_id IS NOT NULL THEN
      FOR v_referral IN
        SELECT *
        FROM public.referrals
        WHERE referee_id = v_subcontractor_id
          AND status = 'signed_up'
          AND completed_at IS NULL
      LOOP
        UPDATE public.referrals
        SET status = 'completed', completed_at = now()
        WHERE id = v_referral.id;

        PERFORM public.grant_referral_reward(v_referral.referrer_id, v_referral.referee_id);
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 3) Consume one-time commission discount when a subcontractor's next job is paid/started (job moves to in_progress)
CREATE OR REPLACE FUNCTION public.consume_next_commission_discount_on_job_start()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub_id uuid;
BEGIN
  IF NEW.status = 'in_progress' AND (OLD.status IS NULL OR OLD.status != 'in_progress') THEN
    SELECT b.subcontractor_id INTO v_sub_id
    FROM public.bids b
    WHERE b.job_id = NEW.id AND b.status = 'accepted'
    LIMIT 1;

    IF v_sub_id IS NOT NULL THEN
      UPDATE public.profiles
      SET next_commission_discount_multiplier = NULL,
          next_commission_discount_reason = NULL
      WHERE id = v_sub_id
        AND next_commission_discount_multiplier IS NOT NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_consume_commission_discount_on_job_start ON public.jobs;
CREATE TRIGGER trg_consume_commission_discount_on_job_start
AFTER UPDATE OF status ON public.jobs
FOR EACH ROW
EXECUTE FUNCTION public.consume_next_commission_discount_on_job_start();

-- 4) Update referral signup trigger to not hardcode $150 (reward_amount kept for legacy display; set to 0)
CREATE OR REPLACE FUNCTION public.process_referral_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer_profile_id uuid;
BEGIN
  IF NEW.referred_by IS NOT NULL AND NEW.referred_by != '' THEN
    SELECT DISTINCT referrer_id INTO v_referrer_profile_id
    FROM public.referrals
    WHERE referral_code = NEW.referred_by
    LIMIT 1;

    IF v_referrer_profile_id IS NOT NULL THEN
      INSERT INTO public.referrals (
        referrer_id,
        referee_id,
        referee_email,
        referral_code,
        status,
        reward_amount
      ) VALUES (
        v_referrer_profile_id,
        NEW.id,
        NEW.email,
        NEW.referred_by,
        'signed_up',
        0
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Fix: Postgres doesn't support CREATE POLICY IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS public.late_payment_strikes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  builder_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  milestone_id uuid NOT NULL REFERENCES public.job_milestones(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL,
  paid_at timestamptz NOT NULL,
  days_to_pay integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS late_payment_strikes_milestone_id_key
  ON public.late_payment_strikes (milestone_id);

CREATE INDEX IF NOT EXISTS late_payment_strikes_builder_profile_id_idx
  ON public.late_payment_strikes (builder_profile_id);

CREATE INDEX IF NOT EXISTS late_payment_strikes_job_id_idx
  ON public.late_payment_strikes (job_id);

ALTER TABLE public.late_payment_strikes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename='late_payment_strikes'
      AND policyname='Admins can read late payment strikes'
  ) THEN
    CREATE POLICY "Admins can read late payment strikes"
      ON public.late_payment_strikes
      FOR SELECT
      USING (public.has_role(auth.uid(), 'admin'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename='late_payment_strikes'
      AND policyname='Builders can read their own late payment strikes'
  ) THEN
    CREATE POLICY "Builders can read their own late payment strikes"
      ON public.late_payment_strikes
      FOR SELECT
      USING (builder_profile_id = public.get_my_profile_id());
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_late_payment_strike_on_milestone_paid()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job_builder_id uuid;
  v_days integer;
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RETURN NEW;
  END IF;

  IF (OLD.status IS DISTINCT FROM 'paid') AND NEW.status = 'paid' THEN
    IF NEW.requested_at IS NULL OR NEW.paid_at IS NULL THEN
      RETURN NEW;
    END IF;

    v_days := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NEW.paid_at - NEW.requested_at)) / 86400))::int;

    IF v_days > 30 THEN
      SELECT j.builder_id INTO v_job_builder_id
      FROM public.jobs j
      WHERE j.id = NEW.job_id;

      IF v_job_builder_id IS NULL THEN
        RETURN NEW;
      END IF;

      INSERT INTO public.late_payment_strikes (
        builder_profile_id,
        job_id,
        milestone_id,
        requested_at,
        paid_at,
        days_to_pay
      ) VALUES (
        v_job_builder_id,
        NEW.job_id,
        NEW.id,
        NEW.requested_at,
        NEW.paid_at,
        v_days
      ) ON CONFLICT (milestone_id) DO NOTHING;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_record_late_payment_strike_on_milestone_paid ON public.job_milestones;
CREATE TRIGGER trg_record_late_payment_strike_on_milestone_paid
AFTER UPDATE OF status, requested_at, paid_at ON public.job_milestones
FOR EACH ROW
EXECUTE FUNCTION public.record_late_payment_strike_on_milestone_paid();

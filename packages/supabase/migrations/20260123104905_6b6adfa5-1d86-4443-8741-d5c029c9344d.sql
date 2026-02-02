-- Allow strikes for overdue-unpaid milestones as well as paid-late milestones

ALTER TABLE public.late_payment_strikes
  ALTER COLUMN paid_at DROP NOT NULL,
  ALTER COLUMN days_to_pay DROP NOT NULL;

ALTER TABLE public.late_payment_strikes
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'paid_late';

CREATE INDEX IF NOT EXISTS late_payment_strikes_kind_idx
  ON public.late_payment_strikes (kind);

-- Update trigger to UPSERT and fill paid_at/days_to_pay when paid late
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
        days_to_pay,
        kind
      ) VALUES (
        v_job_builder_id,
        NEW.job_id,
        NEW.id,
        NEW.requested_at,
        NEW.paid_at,
        v_days,
        'paid_late'
      )
      ON CONFLICT (milestone_id) DO UPDATE
        SET paid_at = EXCLUDED.paid_at,
            days_to_pay = EXCLUDED.days_to_pay,
            kind = 'paid_late';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Store applied commission rate on accepted bid when job starts (for audit + consistent UI)
ALTER TABLE public.bids
ADD COLUMN IF NOT EXISTS commission_rate_applied numeric;

CREATE OR REPLACE FUNCTION public.consume_next_commission_discount_on_job_start()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bid record;
  v_completed_count integer := 0;
  v_base_rate numeric := 0.10;
  v_multiplier numeric;
  v_final_rate numeric;
BEGIN
  IF NEW.status = 'in_progress' AND (OLD.status IS NULL OR OLD.status != 'in_progress') THEN
    SELECT * INTO v_bid
    FROM public.bids b
    WHERE b.job_id = NEW.id AND b.status = 'accepted'
    LIMIT 1;

    IF v_bid IS NULL THEN
      RETURN NEW;
    END IF;

    -- completed jobs count with same builder (repeat threshold is 3+)
    SELECT COUNT(*) INTO v_completed_count
    FROM public.jobs j
    JOIN public.bids b ON b.job_id = j.id AND b.status = 'accepted'
    WHERE b.subcontractor_id = v_bid.subcontractor_id
      AND j.builder_id = NEW.builder_id
      AND j.status = 'completed';

    -- base commission rules
    IF v_bid.amount >= 75000 THEN
      v_base_rate := 0.05;
    ELSIF v_completed_count >= 3 THEN
      v_base_rate := 0.075;
    ELSE
      v_base_rate := 0.10;
    END IF;

    SELECT next_commission_discount_multiplier INTO v_multiplier
    FROM public.profiles
    WHERE id = v_bid.subcontractor_id;

    v_final_rate := v_base_rate;
    IF v_multiplier IS NOT NULL THEN
      v_final_rate := v_base_rate * v_multiplier;
    END IF;

    UPDATE public.bids
    SET commission_rate_applied = v_final_rate,
        updated_at = now()
    WHERE id = v_bid.id;

    -- consume one-time discount
    IF v_multiplier IS NOT NULL THEN
      UPDATE public.profiles
      SET next_commission_discount_multiplier = NULL,
          next_commission_discount_reason = NULL
      WHERE id = v_bid.subcontractor_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Rate progress logs for schedule_of_rates jobs

CREATE TABLE IF NOT EXISTS public.rate_progress_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  bid_rate_item_id uuid NOT NULL REFERENCES public.bid_rate_items(id) ON DELETE CASCADE,
  subcontractor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quantity_completed numeric NOT NULL DEFAULT 0,
  work_date date NOT NULL DEFAULT current_date,
  notes text,
  receipt_urls text[],
  status text NOT NULL DEFAULT 'pending',
  approved_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.rate_progress_logs IS 'Progress entries against bid_rate_items for schedule_of_rates pricing.';
COMMENT ON COLUMN public.rate_progress_logs.status IS 'pending | approved | rejected';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'rate_progress_logs_status_check'
  ) THEN
    ALTER TABLE public.rate_progress_logs
      ADD CONSTRAINT rate_progress_logs_status_check
      CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_rate_progress_logs_job_id ON public.rate_progress_logs(job_id);
CREATE INDEX IF NOT EXISTS idx_rate_progress_logs_sub_id ON public.rate_progress_logs(subcontractor_id);
CREATE INDEX IF NOT EXISTS idx_rate_progress_logs_bid_rate_item_id ON public.rate_progress_logs(bid_rate_item_id);

ALTER TABLE public.rate_progress_logs ENABLE ROW LEVEL SECURITY;

-- Subcontractor can view their own logs for the job
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='rate_progress_logs' AND policyname='Subcontractor can view own rate progress logs'
  ) THEN
    CREATE POLICY "Subcontractor can view own rate progress logs"
      ON public.rate_progress_logs
      FOR SELECT
      USING (subcontractor_id = public.get_my_profile_id());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='rate_progress_logs' AND policyname='Subcontractor can insert rate progress logs for accepted schedule_of_rates bids'
  ) THEN
    CREATE POLICY "Subcontractor can insert rate progress logs for accepted schedule_of_rates bids"
      ON public.rate_progress_logs
      FOR INSERT
      WITH CHECK (
        subcontractor_id = public.get_my_profile_id()
        AND EXISTS (
          SELECT 1
          FROM public.bids b
          JOIN public.bid_rate_items bri ON bri.bid_id = b.id
          WHERE b.job_id = rate_progress_logs.job_id
            AND b.subcontractor_id = public.get_my_profile_id()
            AND b.status = 'accepted'
            AND b.pricing_type = 'schedule_of_rates'
            AND bri.id = rate_progress_logs.bid_rate_item_id
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='rate_progress_logs' AND policyname='Builder can view rate progress logs for own jobs'
  ) THEN
    CREATE POLICY "Builder can view rate progress logs for own jobs"
      ON public.rate_progress_logs
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1 FROM public.jobs j
          WHERE j.id = rate_progress_logs.job_id
            AND j.builder_id = public.get_my_profile_id()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='rate_progress_logs' AND policyname='Builder can approve or reject rate progress logs'
  ) THEN
    CREATE POLICY "Builder can approve or reject rate progress logs"
      ON public.rate_progress_logs
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.jobs j
          WHERE j.id = rate_progress_logs.job_id
            AND j.builder_id = public.get_my_profile_id()
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.jobs j
          WHERE j.id = rate_progress_logs.job_id
            AND j.builder_id = public.get_my_profile_id()
        )
      );
  END IF;
END;
$$;


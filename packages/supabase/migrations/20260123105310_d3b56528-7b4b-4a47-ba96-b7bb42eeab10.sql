-- Hourly job completion requests

CREATE TABLE IF NOT EXISTS public.job_completion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  subcontractor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by uuid REFERENCES public.profiles(id),
  status text NOT NULL DEFAULT 'requested',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS job_completion_requests_job_id_key
  ON public.job_completion_requests (job_id);

ALTER TABLE public.job_completion_requests ENABLE ROW LEVEL SECURITY;

-- Policies: involved builder/sub can view
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='job_completion_requests' AND policyname='Involved users can view job completion requests'
  ) THEN
    CREATE POLICY "Involved users can view job completion requests"
      ON public.job_completion_requests
      FOR SELECT
      USING (
        -- builder who owns the job
        EXISTS (
          SELECT 1 FROM public.jobs j
          WHERE j.id = job_completion_requests.job_id
            AND j.builder_id = public.get_my_profile_id()
        )
        OR
        -- subcontractor who requested (accepted on that job)
        job_completion_requests.subcontractor_id = public.get_my_profile_id()
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='job_completion_requests' AND policyname='Subcontractor can request completion for accepted hourly jobs'
  ) THEN
    CREATE POLICY "Subcontractor can request completion for accepted hourly jobs"
      ON public.job_completion_requests
      FOR INSERT
      WITH CHECK (
        job_completion_requests.subcontractor_id = public.get_my_profile_id()
        AND EXISTS (
          SELECT 1
          FROM public.bids b
          WHERE b.job_id = job_completion_requests.job_id
            AND b.subcontractor_id = public.get_my_profile_id()
            AND b.status = 'accepted'
            AND b.pricing_type = 'hourly'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='job_completion_requests' AND policyname='Builder can approve completion requests'
  ) THEN
    CREATE POLICY "Builder can approve completion requests"
      ON public.job_completion_requests
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1 FROM public.jobs j
          WHERE j.id = job_completion_requests.job_id
            AND j.builder_id = public.get_my_profile_id()
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.jobs j
          WHERE j.id = job_completion_requests.job_id
            AND j.builder_id = public.get_my_profile_id()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='job_completion_requests' AND policyname='Admins can view job completion requests'
  ) THEN
    CREATE POLICY "Admins can view job completion requests"
      ON public.job_completion_requests
      FOR SELECT
      USING (public.has_role(auth.uid(), 'admin'));
  END IF;
END;
$$;

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.set_job_completion_requests_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_job_completion_requests_updated_at ON public.job_completion_requests;
CREATE TRIGGER trg_job_completion_requests_updated_at
BEFORE UPDATE ON public.job_completion_requests
FOR EACH ROW
EXECUTE FUNCTION public.set_job_completion_requests_updated_at();

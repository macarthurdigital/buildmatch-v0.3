-- Allow schedule_of_rates (and cost_plus) to request job completion; policy currently only allows hourly

DROP POLICY IF EXISTS "Subcontractor can request completion for accepted hourly jobs"
  ON public.job_completion_requests;

CREATE POLICY "Subcontractor can request completion for accepted hourly cost_plus schedule_of_rates jobs"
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
        AND b.pricing_type IN ('hourly', 'cost_plus', 'schedule_of_rates')
    )
  );

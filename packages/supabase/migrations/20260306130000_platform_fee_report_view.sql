-- Platform fee reporting: view over succeeded payment intents.
-- Single source of truth remains payment_intents.application_fee_amount.
-- SECURITY INVOKER so RLS on payment_intents applies; admin uses service role for full totals.

CREATE VIEW public.platform_fee_report
WITH (security_invoker = true)
AS
SELECT
  id,
  job_id,
  milestone_id,
  amount,
  application_fee_amount,
  status,
  created_at
FROM public.payment_intents
WHERE status = 'succeeded';

COMMENT ON VIEW public.platform_fee_report IS 'Succeeded payments with platform fee (application_fee_amount) for reporting; source: payment_intents';

-- Allow service role to query for admin reporting
GRANT SELECT ON public.platform_fee_report TO service_role;

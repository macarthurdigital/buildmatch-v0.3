-- Allow subcontractor premium plan_type (webhook writes "subcontractor_premium" for subcontractor subscriptions)
ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_plan_type_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_plan_type_check
  CHECK (plan_type IN ('pro', 'premium', 'builder_premium', 'subcontractor_premium'));

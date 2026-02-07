-- Builder subscriptions: allow plan_type 'pro' (Pro tier) in addition to 'premium' and 'builder_premium'
-- get_builder_subscription_status returns plan_type as current_tier; app uses starter/pro/premium

ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_plan_type_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_plan_type_check
  CHECK (plan_type IN ('pro', 'premium', 'builder_premium'));

-- Allow service_role to manage subscriptions (webhooks use service role to upsert)
CREATE POLICY "Service role can manage subscriptions"
ON public.subscriptions
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

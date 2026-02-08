-- Allow 'incomplete' status: Stripe sends this when subscription is created but first payment not yet confirmed.
-- We were mapping it to 'expired', so new subs showed as expired until payment completed.

ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_status_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('active', 'cancelled', 'expired', 'past_due', 'incomplete'));

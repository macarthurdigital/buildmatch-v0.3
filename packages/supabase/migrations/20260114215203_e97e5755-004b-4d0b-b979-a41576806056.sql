-- Create subscriptions table to track premium memberships
CREATE TABLE public.subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_type TEXT NOT NULL DEFAULT 'premium' CHECK (plan_type IN ('premium', 'builder_premium')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'expired', 'past_due')),
  stripe_subscription_id TEXT,
  stripe_customer_id TEXT,
  current_period_start TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  current_period_end TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '1 month'),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(profile_id, plan_type)
);

-- Enable RLS
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can view their own subscription
CREATE POLICY "Users can view own subscription"
ON public.subscriptions FOR SELECT
USING (profile_id IN (
  SELECT id FROM profiles WHERE user_id = auth.uid()
));

-- Only admins can insert/update subscriptions (via webhook or admin)
CREATE POLICY "Admins can manage subscriptions"
ON public.subscriptions FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Create index for faster lookups
CREATE INDEX idx_subscriptions_profile_id ON public.subscriptions(profile_id);
CREATE INDEX idx_subscriptions_status ON public.subscriptions(status);

-- Create updated_at trigger
CREATE TRIGGER update_subscriptions_updated_at
BEFORE UPDATE ON public.subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to get premium subcontractors by trade
CREATE OR REPLACE FUNCTION public.get_premium_subcontractors_by_trade(trade trade_type, limit_count integer DEFAULT 5)
RETURNS TABLE (
  profile_id UUID,
  full_name TEXT,
  company_name TEXT,
  years_experience INTEGER,
  avg_rating NUMERIC,
  total_reviews BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    p.id as profile_id,
    p.full_name,
    p.company_name,
    sp.years_experience,
    COALESCE(AVG(r.rating), 0) as avg_rating,
    COUNT(r.id) as total_reviews
  FROM profiles p
  JOIN subcontractor_profiles sp ON sp.profile_id = p.id
  JOIN subscriptions s ON s.profile_id = p.id
  LEFT JOIN reviews r ON r.reviewee_id = p.id
  WHERE p.role = 'subcontractor'
    AND trade = ANY(sp.trades)
    AND sp.application_status = 'approved'
    AND s.status = 'active'
    AND s.plan_type = 'premium'
    AND s.current_period_end > now()
  GROUP BY p.id, p.full_name, p.company_name, sp.years_experience
  ORDER BY avg_rating DESC, total_reviews DESC
  LIMIT limit_count;
$$;
-- Create preferred_contacts table for builders to save favorite subcontractors
CREATE TABLE public.preferred_contacts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  builder_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subcontractor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(builder_id, subcontractor_id)
);

-- Enable RLS
ALTER TABLE public.preferred_contacts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for preferred_contacts
CREATE POLICY "Builders can view own preferred contacts"
ON public.preferred_contacts
FOR SELECT
USING (builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Builders can insert preferred contacts"
ON public.preferred_contacts
FOR INSERT
WITH CHECK (builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid() AND role = 'builder'));

CREATE POLICY "Builders can delete preferred contacts"
ON public.preferred_contacts
FOR DELETE
USING (builder_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Create referrals table
CREATE TABLE public.referrals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL UNIQUE,
  referee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  referee_email TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'signed_up', 'completed', 'paid')),
  reward_amount NUMERIC NOT NULL DEFAULT 100,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  paid_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

-- RLS Policies for referrals
CREATE POLICY "Users can view own referrals"
ON public.referrals
FOR SELECT
USING (referrer_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert referrals"
ON public.referrals
FOR INSERT
WITH CHECK (referrer_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Add referral_code column to profiles for tracking who referred them
ALTER TABLE public.profiles ADD COLUMN referred_by TEXT;
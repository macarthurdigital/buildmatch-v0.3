-- Stripe Connect Integration Tables
-- Creates tables for Stripe Connect Express accounts, payment methods, and payment intents

-- Create enum for Stripe account onboarding status
CREATE TYPE public.stripe_onboarding_status AS ENUM (
	'pending',
	'in_progress',
	'complete',
	'rejected'
);

-- Create stripe_accounts table for subcontractors
CREATE TABLE public.stripe_accounts (
	id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
	profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
	stripe_account_id TEXT NOT NULL UNIQUE,
	onboarding_status public.stripe_onboarding_status NOT NULL DEFAULT 'pending',
	onboarding_link TEXT,
	charges_enabled BOOLEAN NOT NULL DEFAULT false,
	payouts_enabled BOOLEAN NOT NULL DEFAULT false,
	details_submitted BOOLEAN NOT NULL DEFAULT false,
	email TEXT,
	country TEXT,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create payment_methods table for builders
CREATE TABLE public.payment_methods (
	id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
	profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
	stripe_payment_method_id TEXT NOT NULL UNIQUE,
	type TEXT NOT NULL,
	is_default BOOLEAN NOT NULL DEFAULT false,
	last4 TEXT,
	brand TEXT,
	exp_month INTEGER,
	exp_year INTEGER,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create payment_intents table for milestone payments
CREATE TABLE public.payment_intents (
	id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
	milestone_id UUID NOT NULL REFERENCES public.job_milestones(id) ON DELETE CASCADE,
	job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
	stripe_payment_intent_id TEXT NOT NULL UNIQUE,
	stripe_account_id TEXT NOT NULL,
	amount NUMERIC NOT NULL,
	application_fee_amount NUMERIC NOT NULL,
	status TEXT NOT NULL,
	payment_method_id UUID REFERENCES public.payment_methods(id) ON DELETE SET NULL,
	metadata JSONB,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create stripe_webhook_events table for webhook logging
CREATE TABLE public.stripe_webhook_events (
	id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
	stripe_event_id TEXT NOT NULL UNIQUE,
	event_type TEXT NOT NULL,
	processed BOOLEAN NOT NULL DEFAULT false,
	payload JSONB NOT NULL,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create disputes table
CREATE TABLE public.disputes (
	id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
	payment_intent_id UUID NOT NULL REFERENCES public.payment_intents(id) ON DELETE CASCADE,
	stripe_dispute_id TEXT NOT NULL UNIQUE,
	amount NUMERIC NOT NULL,
	status TEXT NOT NULL,
	reason TEXT,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add default_payment_method_id to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS default_payment_method_id TEXT;

-- Create indexes for foreign keys and frequently queried fields
CREATE INDEX idx_stripe_accounts_profile_id ON public.stripe_accounts(profile_id);
CREATE INDEX idx_stripe_accounts_stripe_account_id ON public.stripe_accounts(stripe_account_id);
CREATE INDEX idx_payment_methods_profile_id ON public.payment_methods(profile_id);
CREATE INDEX idx_payment_methods_stripe_payment_method_id ON public.payment_methods(stripe_payment_method_id);
CREATE INDEX idx_payment_intents_milestone_id ON public.payment_intents(milestone_id);
CREATE INDEX idx_payment_intents_job_id ON public.payment_intents(job_id);
CREATE INDEX idx_payment_intents_stripe_payment_intent_id ON public.payment_intents(stripe_payment_intent_id);
CREATE INDEX idx_payment_intents_status ON public.payment_intents(status);
CREATE INDEX idx_stripe_webhook_events_stripe_event_id ON public.stripe_webhook_events(stripe_event_id);
CREATE INDEX idx_stripe_webhook_events_processed ON public.stripe_webhook_events(processed);
CREATE INDEX idx_disputes_payment_intent_id ON public.disputes(payment_intent_id);
CREATE INDEX idx_disputes_stripe_dispute_id ON public.disputes(stripe_dispute_id);

-- Enable RLS on all tables
ALTER TABLE public.stripe_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;

-- RLS Policies for stripe_accounts
-- Users can only view/update their own Stripe account
CREATE POLICY "Users can view own stripe account"
ON public.stripe_accounts
FOR SELECT
USING (
	profile_id IN (
		SELECT id FROM public.profiles WHERE user_id = auth.uid()
	)
);

CREATE POLICY "Users can insert own stripe account"
ON public.stripe_accounts
FOR INSERT
WITH CHECK (
	profile_id IN (
		SELECT id FROM public.profiles WHERE user_id = auth.uid()
	)
);

CREATE POLICY "Users can update own stripe account"
ON public.stripe_accounts
FOR UPDATE
USING (
	profile_id IN (
		SELECT id FROM public.profiles WHERE user_id = auth.uid()
	)
);

-- RLS Policies for payment_methods
-- Users can only view/update their own payment methods
CREATE POLICY "Users can view own payment methods"
ON public.payment_methods
FOR SELECT
USING (
	profile_id IN (
		SELECT id FROM public.profiles WHERE user_id = auth.uid()
	)
);

CREATE POLICY "Users can insert own payment methods"
ON public.payment_methods
FOR INSERT
WITH CHECK (
	profile_id IN (
		SELECT id FROM public.profiles WHERE user_id = auth.uid()
	)
);

CREATE POLICY "Users can update own payment methods"
ON public.payment_methods
FOR UPDATE
USING (
	profile_id IN (
		SELECT id FROM public.profiles WHERE user_id = auth.uid()
	)
);

CREATE POLICY "Users can delete own payment methods"
ON public.payment_methods
FOR DELETE
USING (
	profile_id IN (
		SELECT id FROM public.profiles WHERE user_id = auth.uid()
	)
);

-- RLS Policies for payment_intents
-- Builders can view payment intents for their jobs
CREATE POLICY "Builders can view payment intents for their jobs"
ON public.payment_intents
FOR SELECT
USING (
	job_id IN (
		SELECT id FROM public.jobs WHERE builder_id IN (
			SELECT id FROM public.profiles WHERE user_id = auth.uid()
		)
	)
);

-- Subcontractors can view payment intents for their milestones
CREATE POLICY "Subcontractors can view payment intents for their milestones"
ON public.payment_intents
FOR SELECT
USING (
	milestone_id IN (
		SELECT id FROM public.job_milestones WHERE job_id IN (
			SELECT job_id FROM public.bids WHERE subcontractor_id IN (
				SELECT id FROM public.profiles WHERE user_id = auth.uid()
			) AND status = 'accepted'
		)
	)
);

-- Builders can create payment intents for their jobs
CREATE POLICY "Builders can create payment intents for their jobs"
ON public.payment_intents
FOR INSERT
WITH CHECK (
	job_id IN (
		SELECT id FROM public.jobs WHERE builder_id IN (
			SELECT id FROM public.profiles WHERE user_id = auth.uid()
		)
	)
);

-- Builders can update payment intents for their jobs
CREATE POLICY "Builders can update payment intents for their jobs"
ON public.payment_intents
FOR UPDATE
USING (
	job_id IN (
		SELECT id FROM public.jobs WHERE builder_id IN (
			SELECT id FROM public.profiles WHERE user_id = auth.uid()
		)
	)
);

-- RLS Policies for stripe_webhook_events
-- Only service role can insert/select webhook events (handled by API routes)
CREATE POLICY "Service role can manage webhook events"
ON public.stripe_webhook_events
FOR ALL
USING (true)
WITH CHECK (true);

-- RLS Policies for disputes
-- Builders and subcontractors can view disputes for their payment intents
CREATE POLICY "Users can view disputes for their payment intents"
ON public.disputes
FOR SELECT
USING (
	payment_intent_id IN (
		SELECT id FROM public.payment_intents WHERE job_id IN (
			SELECT id FROM public.jobs WHERE builder_id IN (
				SELECT id FROM public.profiles WHERE user_id = auth.uid()
			)
		)
		OR payment_intent_id IN (
			SELECT id FROM public.payment_intents WHERE milestone_id IN (
				SELECT id FROM public.job_milestones WHERE job_id IN (
					SELECT job_id FROM public.bids WHERE subcontractor_id IN (
						SELECT id FROM public.profiles WHERE user_id = auth.uid()
					) AND status = 'accepted'
				)
			)
		)
	)
);

-- Service role can insert disputes (via webhook)
CREATE POLICY "Service role can insert disputes"
ON public.disputes
FOR INSERT
WITH CHECK (true);

-- Service role can update disputes (via webhook)
CREATE POLICY "Service role can update disputes"
ON public.disputes
FOR UPDATE
USING (true)
WITH CHECK (true);

-- Grant permissions to service_role for webhook processing
GRANT SELECT, INSERT, UPDATE ON public.stripe_accounts TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.payment_methods TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.payment_intents TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.stripe_webhook_events TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.disputes TO service_role;

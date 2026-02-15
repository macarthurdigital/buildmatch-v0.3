/**
 * Shared helper to create a Stripe Checkout Session for subscription checkout.
 * Ensures the profile has a Stripe customer, then creates a subscription checkout session.
 * Used by builder and subcontractor subscription checkout routes.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureBuilderStripeCustomer } from "./ensure-builder-customer";
import { stripe } from "./server";

export interface CreateSubscriptionCheckoutSessionParams {
	admin: SupabaseClient;
	profile: {
		id: string;
		stripe_customer_id?: string | null;
		email?: string;
	};
	userId: string;
	priceId: string;
	successUrl: string;
	cancelUrl: string;
	metadata: { profile_id: string; user_id: string; plan: string };
}

/**
 * Ensures the profile has a Stripe customer, then creates a checkout session.
 * Returns the session; caller should return session.url to the client.
 */
export async function createSubscriptionCheckoutSession(
	params: CreateSubscriptionCheckoutSessionParams,
) {
	const { admin, profile, userId, priceId, successUrl, cancelUrl, metadata } =
		params;

	const { customerId } = await ensureBuilderStripeCustomer({
		admin,
		profile: {
			id: profile.id,
			stripe_customer_id: profile.stripe_customer_id,
		},
		userId,
		email: profile.email,
	});

	const session = await stripe.checkout.sessions.create({
		mode: "subscription",
		customer: customerId,
		line_items: [{ price: priceId, quantity: 1 }],
		success_url: successUrl,
		cancel_url: cancelUrl,
		metadata,
	});

	return session;
}

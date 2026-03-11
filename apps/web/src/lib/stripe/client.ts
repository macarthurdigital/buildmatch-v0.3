/**
 * Client-side Stripe.js initialization
 * Use this for browser-based Stripe Elements
 */

import { loadStripe, type Stripe as StripeType } from "@stripe/stripe-js";

const STRIPE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

if (!STRIPE_PUBLISHABLE_KEY) {
	console.warn(
		"NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set. Stripe Elements will not work.",
	);
}

let stripePromise: Promise<StripeType | null> | null = null;

/**
 * Load Stripe.js instance
 * Returns a promise that resolves to the Stripe instance
 * Cached to avoid creating multiple instances
 */
export function getStripe(): Promise<StripeType | null> {
	if (!STRIPE_PUBLISHABLE_KEY) {
		return Promise.resolve(null);
	}

	if (!stripePromise) {
		stripePromise = loadStripe(STRIPE_PUBLISHABLE_KEY);
	}

	return stripePromise;
}

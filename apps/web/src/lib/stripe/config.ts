/**
 * Stripe configuration constants
 */

export const STRIPE_CURRENCY = "aud"; // Australian Dollars

export const STRIPE_CONFIG = {
	currency: STRIPE_CURRENCY,
	// Minimum charge amount in cents (AUD $0.50)
	minChargeAmount: 50,
} as const;

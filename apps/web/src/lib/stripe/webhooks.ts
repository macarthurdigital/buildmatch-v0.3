/**
 * Stripe webhook utilities
 */

import Stripe from "stripe";
import { stripe } from "./server";

const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

/**
 * Verify webhook signature
 */
export function verifyWebhookSignature(
	payload: string | Buffer,
	signature: string,
): Stripe.Event {
	if (!STRIPE_WEBHOOK_SECRET) {
		throw new Error("STRIPE_WEBHOOK_SECRET is not set");
	}

	try {
		return stripe.webhooks.constructEvent(
			payload,
			signature,
			STRIPE_WEBHOOK_SECRET,
		);
	} catch (error: any) {
		throw new Error(`Webhook signature verification failed: ${error.message}`);
	}
}

/**
 * Webhook event types we handle
 */
export const WEBHOOK_EVENTS = {
	PAYMENT_INTENT_SUCCEEDED: "payment_intent.succeeded",
	PAYMENT_INTENT_PAYMENT_FAILED: "payment_intent.payment_failed",
	ACCOUNT_UPDATED: "account.updated",
	CHARGE_DISPUTE_CREATED: "charge.dispute.created",
	PAYOUT_PAID: "payout.paid",
} as const;

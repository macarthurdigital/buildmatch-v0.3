/**
 * Stripe webhook utilities
 */

import type Stripe from "stripe";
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
 * Webhook event types we handle with app logic
 */
export const WEBHOOK_EVENTS = {
	PAYMENT_INTENT_SUCCEEDED: "payment_intent.succeeded",
	PAYMENT_INTENT_PAYMENT_FAILED: "payment_intent.payment_failed",
	PAYMENT_INTENT_CREATED: "payment_intent.created",
	PAYMENT_INTENT_AMOUNT_CAPTURABLE_UPDATED:
		"payment_intent.amount_capturable_updated",
	ACCOUNT_UPDATED: "account.updated",
	CHARGE_DISPUTE_CREATED: "charge.dispute.created",
	CHARGE_DISPUTE_UPDATED: "charge.dispute.updated",
	CHARGE_DISPUTE_CLOSED: "charge.dispute.closed",
	CHARGE_SUCCEEDED: "charge.succeeded",
	CHARGE_REFUNDED: "charge.refunded",
	PAYOUT_PAID: "payout.paid",
	// Builder subscriptions
	CUSTOMER_SUBSCRIPTION_CREATED: "customer.subscription.created",
	CUSTOMER_SUBSCRIPTION_UPDATED: "customer.subscription.updated",
	CUSTOMER_SUBSCRIPTION_DELETED: "customer.subscription.deleted",
} as const;

/**
 * Event types we acknowledge (return 200) but do not act on.
 * These are normal for Connect + capture flows; payment_intent.succeeded
 * already drives our milestone/DB updates.
 */
export const WEBHOOK_ACK_ONLY = [
	"charge.captured", // Sent when capture happens; we use payment_intent.succeeded
	"transfer.created", // Connect: transfer to connected account
	"application_fee.created", // Connect: platform fee
	"payment.created", // Legacy/duplicate of payment_intent flow
] as const;

/**
 * Server-only: sync a payment intent's status from Stripe into the DB.
 * Called when the DB holds a non-terminal status (e.g. requires_capture)
 * but Stripe may have progressed (e.g. succeeded) due to a missed webhook.
 */

import { stripe } from "@/lib/stripe/server";

/**
 * Retrieve the current status of a PaymentIntent from Stripe and, if it differs
 * from what is stored in the DB, update payment_intents (and job_milestones when
 * the intent has succeeded).
 *
 * Returns { status } using the Stripe-authoritative value, or null if the PI row
 * cannot be found in the DB.
 */
export async function syncPaymentIntentFromStripe(
	admin: any,
	stripePaymentIntentId: string,
): Promise<{ status: string } | null> {
	const { data: piRow } = await admin
		.from("payment_intents")
		.select("id, status, milestone_id")
		.eq("stripe_payment_intent_id", stripePaymentIntentId)
		.maybeSingle();

	if (!piRow) return null;

	let stripeStatus: string;
	try {
		const intent = await stripe.paymentIntents.retrieve(
			stripePaymentIntentId,
		);
		stripeStatus = intent.status;
	} catch (err) {
		console.error(
			`[syncPaymentIntent] Failed to retrieve ${stripePaymentIntentId} from Stripe:`,
			err,
		);
		return { status: piRow.status };
	}

	if (stripeStatus === piRow.status) {
		return { status: stripeStatus };
	}

	await admin
		.from("payment_intents")
		.update({ status: stripeStatus, updated_at: new Date().toISOString() })
		.eq("stripe_payment_intent_id", stripePaymentIntentId);

	if (stripeStatus === "succeeded" && piRow.milestone_id) {
		const { data: milestone } = await admin
			.from("job_milestones")
			.select("status")
			.eq("id", piRow.milestone_id)
			.maybeSingle();

		if (milestone && milestone.status !== "paid") {
			await admin
				.from("job_milestones")
				.update({
					status: "paid",
					paid_at: new Date().toISOString(),
					updated_at: new Date().toISOString(),
				})
				.eq("id", piRow.milestone_id);
		}
	}

	return { status: stripeStatus };
}

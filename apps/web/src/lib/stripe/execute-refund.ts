/**
 * Server-only: execute a Stripe refund and update DB.
 * Used by POST /api/stripe/refunds/create and PATCH /api/refund-requests/[id] (approve/adjust).
 */

import type Stripe from "stripe";
import {
	canRefundPaymentIntent,
	PAYMENT_INTENT_STATUS,
} from "@/lib/stripe/payment-intents";
import { sendTransactionalEmail } from "@/lib/transactional-email";

export interface ExecuteRefundParams {
	/** Stripe PaymentIntent id (pi_xxx). Provide this when caller has it. */
	stripe_payment_intent_id?: string;
	/** Our internal payment_intents.id (UUID). Use when resolving from refund_request. */
	payment_intent_id?: string;
	/** Refund amount in dollars. Omit or null for full remaining. */
	amount_dollars?: number | null;
	reason?: string | null;
	/** If true, send refund_processed email to subcontractor. Set false when responding to refund request (caller sends refund_request_approved). */
	sendSubEmail?: boolean;
}

export interface ExecuteRefundResult {
	refund_id: string;
	amount: number;
}

/**
 * Load payment intent row by stripe id or our id.
 */
async function getPaymentIntentRow(
	admin: any,
	params: ExecuteRefundParams,
): Promise<{
	id: string;
	stripe_payment_intent_id: string;
	status: string;
	amount: number;
	milestone_id: string | null;
	job_id: string;
} | null> {
	if (params.stripe_payment_intent_id) {
		const { data } = await admin
			.from("payment_intents")
			.select(
				"id, stripe_payment_intent_id, status, amount, milestone_id, job_id",
			)
			.eq("stripe_payment_intent_id", params.stripe_payment_intent_id)
			.maybeSingle();
		return data;
	}
	if (params.payment_intent_id) {
		const { data } = await admin
			.from("payment_intents")
			.select(
				"id, stripe_payment_intent_id, status, amount, milestone_id, job_id",
			)
			.eq("id", params.payment_intent_id)
			.maybeSingle();
		return data;
	}
	return null;
}

/**
 * Execute refund: validate, create Stripe refund, update payment_intents and job_milestones, insert refunds row.
 * Optionally send refund_processed email to subcontractor.
 */
export async function executeRefund(
	admin: any,
	stripe: Stripe,
	params: ExecuteRefundParams,
): Promise<ExecuteRefundResult> {
	const paymentIntent = await getPaymentIntentRow(admin, params);
	if (!paymentIntent) {
		throw new Error("Payment intent not found");
	}

	if (!canRefundPaymentIntent(paymentIntent.status)) {
		throw new Error(
			`Payment intent cannot be refunded. Current status: ${paymentIntent.status}`,
		);
	}

	const originalDollars = Number(paymentIntent.amount) / 100;
	const { data: existingRefunds } = await admin
		.from("refunds")
		.select("amount")
		.eq("payment_intent_id", paymentIntent.id);
	const totalRefundedDollars = (existingRefunds ?? []).reduce(
		(sum: number, r: { amount: number }) => sum + Number(r.amount),
		0,
	);
	const remainingDollars = Math.max(0, originalDollars - totalRefundedDollars);

	const refundAmountDollars =
		params.amount_dollars != null && params.amount_dollars > 0
			? params.amount_dollars
			: remainingDollars;

	if (refundAmountDollars <= 0 || refundAmountDollars > remainingDollars) {
		throw new Error(
			refundAmountDollars <= 0
				? "Refund amount must be greater than zero"
				: "Refund amount cannot exceed remaining refundable amount",
		);
	}

	const amountCents = Math.round(refundAmountDollars * 100);
	const isFullRefund = refundAmountDollars >= remainingDollars;
	const stripePiId = paymentIntent.stripe_payment_intent_id;

	const stripePi = await stripe.paymentIntents.retrieve(stripePiId, {
		expand: ["latest_charge"],
	});

	const chargeId =
		typeof stripePi.latest_charge === "string"
			? stripePi.latest_charge
			: stripePi.latest_charge?.id;

	if (!chargeId) {
		throw new Error("No charge found for this payment intent");
	}

	const refund = await stripe.refunds.create({
		charge: chargeId,
		amount: amountCents,
		reason:
			params.reason === "duplicate" ? "duplicate" : "requested_by_customer",
		metadata: {
			payment_intent_id: stripePiId,
			our_payment_intent_id: paymentIntent.id,
		},
	});

	const newStatus = isFullRefund
		? PAYMENT_INTENT_STATUS.REFUNDED
		: PAYMENT_INTENT_STATUS.PARTIALLY_REFUNDED;

	await admin
		.from("payment_intents")
		.update({
			status: newStatus,
			updated_at: new Date().toISOString(),
		})
		.eq("id", paymentIntent.id);

	if (paymentIntent.milestone_id != null && isFullRefund) {
		await admin
			.from("job_milestones")
			.update({
				status: "refunded",
				updated_at: new Date().toISOString(),
			})
			.eq("id", paymentIntent.milestone_id);
	}

	try {
		await admin.from("refunds").insert({
			payment_intent_id: paymentIntent.id,
			stripe_refund_id: refund.id,
			amount: refundAmountDollars,
			reason: params.reason ?? null,
			updated_at: new Date().toISOString(),
		});
	} catch (e) {
		console.warn("[executeRefund] refunds table insert skipped:", e);
	}

	if (params.sendSubEmail !== false) {
		try {
			const { data: acceptedBid } = await admin
				.from("bids")
				.select("subcontractor_id")
				.eq("job_id", paymentIntent.job_id)
				.eq("status", "accepted")
				.limit(1)
				.maybeSingle();

			if (acceptedBid?.subcontractor_id) {
				const { data: subProfile } = await admin
					.from("profiles")
					.select("user_id")
					.eq("id", acceptedBid.subcontractor_id)
					.maybeSingle();

				if (subProfile?.user_id) {
					let label = "Timesheet payment";
					if (paymentIntent.milestone_id != null) {
						const { data: milestoneRow } = await admin
							.from("job_milestones")
							.select("title")
							.eq("id", paymentIntent.milestone_id)
							.maybeSingle();
						label = milestoneRow?.title ?? "Milestone payment";
					}

					const amountStr = refundAmountDollars.toLocaleString();
					const message = `A refund of $${amountStr} for ${label} has been processed.\n\nYou should see the refund in your account within 5–10 business days.\n\nIf you have any questions or something doesn't look right, please contact BuildMatch support.`;

					await sendTransactionalEmail(admin, {
						recipientUserId: subProfile.user_id,
						type: "refund_processed",
						title: "Refund processed",
						message,
						link: `/subcontractor/jobs/${paymentIntent.job_id}`,
					});
				}
			}
		} catch (e) {
			console.error("[executeRefund] Refund notification email failed:", e);
		}
	}

	return { refund_id: refund.id, amount: refundAmountDollars };
}

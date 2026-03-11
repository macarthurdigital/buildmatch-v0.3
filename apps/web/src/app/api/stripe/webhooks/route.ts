/**
 * POST /api/stripe/webhooks
 *
 * Stripe webhook endpoint for processing payment and account events.
 * Verifies webhook signature, logs events, and routes to appropriate handlers.
 * Implements idempotency to prevent duplicate processing.
 *
 * Handled events:
 *   - payment_intent.succeeded: Updates milestone to paid, sends notification
 *   - payment_intent.payment_failed: Reverts milestone to approved, notifies builder
 *   - payment_intent.created: Syncs payment intent status in DB
 *   - payment_intent.amount_capturable_updated: Syncs payment intent status in DB
 *   - charge.succeeded: Acknowledged (no-op; payment_intent.succeeded already handles success)
 *   - account.updated: Updates subcontractor Stripe account status
 *   - charge.dispute.created: Creates dispute record, updates payment intent
 *   - payout.paid: Logs payout (optional)
 *
 * Acknowledged only (no app logic; normal for Connect + capture):
 *   - charge.captured, transfer.created, application_fee.created, payment.created
 *
 * Authentication: Requires Stripe signature header (stripe-signature)
 * Request: POST (raw body from Stripe)
 * Response:
 *   - 200: { received: true }
 *   - 400: { error: "Missing stripe-signature header" | "Invalid signature" }
 *   - 500: { error: "Webhook processing failed", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
	verifyWebhookSignature,
	WEBHOOK_ACK_ONLY,
	WEBHOOK_EVENTS,
} from "@/lib/stripe/webhooks";
import {
	handleSubscriptionUpdated,
	handleSubscriptionDeleted,
} from "@/lib/stripe/subscription-webhooks";
import { stripe } from "@/lib/stripe/server";
import { sendTransactionalEmail } from "@/lib/transactional-email";
import {
	createFetchWithTimeout,
	isSupabaseConnectionTimeout,
} from "@/lib/supabase-api";
import { ensureStripeInvoiceInDepot } from "@/lib/invoices/ensure-stripe-invoice-in-depot";
import type Stripe from "stripe";

const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function POST(req: NextRequest) {
	try {
		if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
			return NextResponse.json(
				{ error: "Server misconfigured" },
				{ status: 500 },
			);
		}

		const signature = req.headers.get("stripe-signature");
		if (!signature) {
			return NextResponse.json(
				{ error: "Missing stripe-signature header" },
				{ status: 400 },
			);
		}

		const body = await req.text();

		// Verify webhook signature
		let event: Stripe.Event;
		try {
			event = verifyWebhookSignature(body, signature);
		} catch (error: any) {
			console.error("Webhook signature verification failed:", error);
			return NextResponse.json(
				{ error: "Invalid signature" },
				{ status: 400 },
			);
		}

		// Log every webhook so fixed vs hourly flows are visible in server logs
		console.log(
			`[Stripe webhook] ${event.type} (${event.id}) → processing`,
		);

		const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
			auth: {
				persistSession: false,
				autoRefreshToken: false,
			},
			db: {
				schema: "public",
			},
			global: {
				fetch: createFetchWithTimeout(),
				headers: {
					apikey: SUPABASE_SERVICE_ROLE_KEY,
				},
			},
		});

		// Check if event already processed (idempotency)
		const { data: existingEvent } = await admin
			.from("stripe_webhook_events")
			.select("id, processed")
			.eq("stripe_event_id", event.id)
			.maybeSingle();

		if (existingEvent?.processed) {
			return NextResponse.json({
				received: true,
				message: "Event already processed",
			});
		}

		// Store event
		await admin.from("stripe_webhook_events").insert({
			stripe_event_id: event.id,
			event_type: event.type,
			processed: false,
			payload: event as any,
		});

		// Route to appropriate handler
		switch (event.type) {
			case WEBHOOK_EVENTS.PAYMENT_INTENT_SUCCEEDED: {
				await handlePaymentIntentSucceeded(admin, event);
				const paymentIntent = event.data.object as Stripe.PaymentIntent;
				try {
					await ensureStripeInvoiceInDepot(admin, paymentIntent.id);
				} catch (e) {
					console.error("[Stripe webhook] ensureStripeInvoiceInDepot failed:", e);
					throw e;
				}
				break;
			}
			case WEBHOOK_EVENTS.PAYMENT_INTENT_PAYMENT_FAILED:
				await handlePaymentIntentFailed(admin, event);
				break;
			case WEBHOOK_EVENTS.PAYMENT_INTENT_CREATED:
			case WEBHOOK_EVENTS.PAYMENT_INTENT_AMOUNT_CAPTURABLE_UPDATED: {
				const pi = event.data.object as Stripe.PaymentIntent;
				await syncPaymentIntentStatus(admin, pi.id, pi.status);
				break;
			}
			case WEBHOOK_EVENTS.CHARGE_SUCCEEDED:
				// No-op; payment_intent.succeeded already handles success
				break;
			case WEBHOOK_EVENTS.ACCOUNT_UPDATED:
				await handleAccountUpdated(admin, event);
				break;
			case WEBHOOK_EVENTS.CHARGE_DISPUTE_CREATED:
				await handleDisputeCreated(admin, event);
				break;
			case WEBHOOK_EVENTS.CHARGE_DISPUTE_UPDATED:
				await handleDisputeUpdated(admin, event);
				break;
			case WEBHOOK_EVENTS.CHARGE_DISPUTE_CLOSED:
				await handleDisputeClosed(admin, event);
				break;
			case WEBHOOK_EVENTS.CHARGE_REFUNDED:
				await handleChargeRefunded(admin, event);
				break;
			case WEBHOOK_EVENTS.PAYOUT_PAID:
				await handlePayoutPaid(admin, event);
				break;
			case WEBHOOK_EVENTS.CUSTOMER_SUBSCRIPTION_CREATED:
			case WEBHOOK_EVENTS.CUSTOMER_SUBSCRIPTION_UPDATED:
				await handleSubscriptionUpdated(admin, event);
				break;
			case WEBHOOK_EVENTS.CUSTOMER_SUBSCRIPTION_DELETED:
				await handleSubscriptionDeleted(admin, event);
				break;
			default:
				// Log only truly unexpected event types (not Connect/capture side-effects)
				if (!(WEBHOOK_ACK_ONLY as readonly string[]).includes(event.type)) {
					console.log(`Unhandled event type: ${event.type}`);
				}
		}

		// Mark event as processed
		await admin
			.from("stripe_webhook_events")
			.update({ processed: true })
			.eq("stripe_event_id", event.id);

		console.log(`[Stripe webhook] ${event.type} (${event.id}) → 200 OK`);
		return NextResponse.json({ received: true });
	} catch (error: any) {
		console.error("Webhook error:", error);
		return NextResponse.json(
			{ error: "Webhook processing failed", details: error.message },
			{ status: 500 },
		);
	}
}

async function syncPaymentIntentStatus(
	admin: any,
	stripePaymentIntentId: string,
	status: string,
) {
	await admin
		.from("payment_intents")
		.update({
			status,
			updated_at: new Date().toISOString(),
		})
		.eq("stripe_payment_intent_id", stripePaymentIntentId);
}

async function handlePaymentIntentSucceeded(
	admin: any,
	event: Stripe.Event,
) {
	const paymentIntent = event.data.object as Stripe.PaymentIntent;

	// Update payment intent status
	await admin
		.from("payment_intents")
		.update({
			status: paymentIntent.status,
			updated_at: new Date().toISOString(),
		})
		.eq("stripe_payment_intent_id", paymentIntent.id);

	// Get milestone ID from metadata
	const milestoneId = paymentIntent.metadata?.milestone_id;
	if (milestoneId) {
		// Update milestone status
		await admin
			.from("job_milestones")
			.update({
				status: "paid",
				paid_at: new Date().toISOString(),
				updated_at: new Date().toISOString(),
			})
			.eq("id", milestoneId);
	}

	// Send payment received email to subcontractor (milestone or hourly)
	const { data: piRow } = await admin
		.from("payment_intents")
		.select("job_id")
		.eq("stripe_payment_intent_id", paymentIntent.id)
		.maybeSingle();
	if (piRow?.job_id) {
		const { data: jobRow } = await admin
			.from("jobs")
			.select("title")
			.eq("id", piRow.job_id)
			.maybeSingle();
		const { data: acceptedBid } = await admin
			.from("bids")
			.select("subcontractor_id")
			.eq("job_id", piRow.job_id)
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
				const link = `/subcontractor/jobs/${piRow.job_id}`;
				const isHourly = !milestoneId;
				const jobTitlePart = jobRow?.title ? ` for "${jobRow.title}"` : "";
				const message = isHourly
					? `Your timesheet payment${jobTitlePart} has been received.`
					: `Your milestone payment${jobTitlePart} has been released.`;
				try {
					await sendTransactionalEmail(admin, {
						recipientUserId: subProfile.user_id,
						type: "milestone_paid",
						title: "Payment received",
						message,
						link,
					});
				} catch (e) {
					console.error("[webhook] Payment email failed:", e);
				}
			}
		}
	}
}

async function handlePaymentIntentFailed(admin: any, event: Stripe.Event) {
	const paymentIntent = event.data.object as Stripe.PaymentIntent;

	// Update payment intent status
	await admin
		.from("payment_intents")
		.update({
			status: paymentIntent.status,
			updated_at: new Date().toISOString(),
		})
		.eq("stripe_payment_intent_id", paymentIntent.id);

	// Revert milestone status to approved
	const milestoneId = paymentIntent.metadata?.milestone_id;
	if (milestoneId) {
		await admin
			.from("job_milestones")
			.update({
				status: "approved",
				updated_at: new Date().toISOString(),
			})
			.eq("id", milestoneId);
	}

	// Notify builder (in-app + email)
	const builderId = paymentIntent.metadata?.builder_id;
	const jobId = paymentIntent.metadata?.job_id;
	if (builderId) {
		const { data: builderProfile } = await admin
			.from("profiles")
			.select("user_id")
			.eq("id", builderId)
			.maybeSingle();

		if (builderProfile?.user_id) {
			let jobTitle: string | null = null;
			if (jobId) {
				const { data: jobRow } = await admin
					.from("jobs")
					.select("title")
					.eq("id", jobId)
					.maybeSingle();
				jobTitle = jobRow?.title ?? null;
			}
			const titleSuffix = jobTitle ? ` — "${jobTitle}"` : "";
			const title = `Payment failed${titleSuffix}`;
			const message =
				"A payment for this job could not be processed. Please check your payment method and try again.";
			const link = jobId ? `/builder/jobs/${jobId}` : undefined;

			await admin.from("notifications").insert({
				user_id: builderProfile.user_id,
				type: "payment_failed",
				title,
				message,
				link: link ?? null,
				read: false,
			});

			try {
				await sendTransactionalEmail(admin, {
					recipientUserId: builderProfile.user_id,
					type: "payment_failed",
					title,
					message,
					link,
				});
			} catch (e) {
				console.error("[webhook] Payment failed email error:", e);
			}
		}
	}
}

async function handleAccountUpdated(admin: any, event: Stripe.Event) {
	const account = event.data.object as Stripe.Account;

	// Update stripe_accounts table
	await admin
		.from("stripe_accounts")
		.update({
			charges_enabled: account.charges_enabled || false,
			payouts_enabled: account.payouts_enabled || false,
			details_submitted: account.details_submitted || false,
			onboarding_status:
				account.details_submitted && account.charges_enabled
					? "complete"
					: account.details_submitted
						? "in_progress"
						: "pending",
			email: account.email || null,
			country: account.country || null,
			updated_at: new Date().toISOString(),
		})
		.eq("stripe_account_id", account.id);
}

/** Resolve Stripe PaymentIntent id from a dispute (object may not include payment_intent). */
async function resolvePaymentIntentIdFromDispute(
	dispute: Stripe.Dispute,
): Promise<string | null> {
	const piId =
		typeof (dispute as any).payment_intent === "string"
			? (dispute as any).payment_intent
			: null;
	if (piId) return piId;
	const chargeId =
		typeof dispute.charge === "string" ? dispute.charge : dispute.charge?.id;
	if (!chargeId) return null;
	try {
		const charge = await stripe.charges.retrieve(chargeId, {
			expand: ["payment_intent"],
		});
		const pi =
			typeof charge.payment_intent === "string"
				? charge.payment_intent
				: charge.payment_intent?.id;
		return pi ?? null;
	} catch {
		return null;
	}
}

/** Insert in-app notifications and send emails to builder and subcontractor for a job. */
async function notifyDisputeParties(
	admin: any,
	jobId: string,
	emailType: "stripe_dispute_created" | "stripe_dispute_updated" | "stripe_dispute_closed",
	title: string,
	message: string,
) {
	const link = `/builder/jobs/${jobId}`;
	const subLink = `/subcontractor/jobs/${jobId}`;
	const { data: job } = await admin
		.from("jobs")
		.select("builder_id, title")
		.eq("id", jobId)
		.single();
	if (!job) return;
	const jobTitleSuffix = job.title ? ` — "${job.title}"` : "";
	const { data: builderProfile } = await admin
		.from("profiles")
		.select("user_id")
		.eq("id", job.builder_id)
		.maybeSingle();
	const { data: acceptedBid } = await admin
		.from("bids")
		.select("subcontractor_id")
		.eq("job_id", jobId)
		.eq("status", "accepted")
		.limit(1)
		.maybeSingle();
	let subUserId: string | null = null;
	if (acceptedBid?.subcontractor_id) {
		const { data: subProfile } = await admin
			.from("profiles")
			.select("user_id")
			.eq("id", acceptedBid.subcontractor_id)
			.maybeSingle();
		subUserId = subProfile?.user_id ?? null;
	}
	const titleWithJob = `${title}${jobTitleSuffix}`;
	const rows: { user_id: string; type: string; title: string; message: string; link: string | null }[] = [];
	if (builderProfile?.user_id) {
		rows.push({
			user_id: builderProfile.user_id,
			type: emailType,
			title: titleWithJob,
			message,
			link,
		});
	}
	if (subUserId) {
		rows.push({
			user_id: subUserId,
			type: emailType,
			title: titleWithJob,
			message,
			link: subLink,
		});
	}
	if (rows.length > 0) {
		await admin.from("notifications").insert(
			rows.map((r) => ({
				user_id: r.user_id,
				type: r.type,
				title: r.title,
				message: r.message,
				link: r.link,
				read: false,
			})),
		);
		for (const r of rows) {
			try {
				await sendTransactionalEmail(admin, {
					recipientUserId: r.user_id,
					type: emailType,
					title: r.title,
					message: r.message,
					link: r.link ?? undefined,
				});
			} catch (e) {
				console.error("[webhook] Dispute email failed:", e);
			}
		}
	}
}

async function handleDisputeCreated(admin: any, event: Stripe.Event) {
	const dispute = event.data.object as Stripe.Dispute;

	const stripePiId = await resolvePaymentIntentIdFromDispute(dispute);
	if (!stripePiId) return;

	const { data: paymentIntent } = await admin
		.from("payment_intents")
		.select("id, job_id")
		.eq("stripe_payment_intent_id", stripePiId)
		.maybeSingle();

	if (!paymentIntent) return;

	await admin.from("disputes").insert({
		payment_intent_id: paymentIntent.id,
		stripe_dispute_id: dispute.id,
		amount: dispute.amount / 100,
		status: dispute.status,
		reason: dispute.reason || null,
		updated_at: new Date().toISOString(),
	});

	await admin
		.from("payment_intents")
		.update({
			status: "disputed",
			updated_at: new Date().toISOString(),
		})
		.eq("id", paymentIntent.id);

	await notifyDisputeParties(
		admin,
		paymentIntent.job_id,
		"stripe_dispute_created",
		"Payment dispute opened",
		"A cardholder has opened a dispute on a payment for this job. You can view and respond in the Stripe Dashboard.",
	);
}

async function handleDisputeUpdated(admin: any, event: Stripe.Event) {
	const dispute = event.data.object as Stripe.Dispute;

	const stripePiId = await resolvePaymentIntentIdFromDispute(dispute);
	if (!stripePiId) return;

	const { data: paymentIntent } = await admin
		.from("payment_intents")
		.select("id, job_id")
		.eq("stripe_payment_intent_id", stripePiId)
		.maybeSingle();
	if (!paymentIntent) return;

	await admin
		.from("disputes")
		.update({
			status: dispute.status,
			reason: dispute.reason ?? null,
			updated_at: new Date().toISOString(),
		})
		.eq("stripe_dispute_id", dispute.id);

	await notifyDisputeParties(
		admin,
		paymentIntent.job_id,
		"stripe_dispute_updated",
		"Payment dispute updated",
		"The status of a payment dispute for this job has been updated. Check the job page for details.",
	);
}

async function handleDisputeClosed(admin: any, event: Stripe.Event) {
	const dispute = event.data.object as Stripe.Dispute;

	const stripePiId = await resolvePaymentIntentIdFromDispute(dispute);
	if (!stripePiId) return;

	const { data: paymentIntent } = await admin
		.from("payment_intents")
		.select("id, job_id, milestone_id")
		.eq("stripe_payment_intent_id", stripePiId)
		.maybeSingle();
	if (!paymentIntent) return;

	await admin
		.from("disputes")
		.update({
			status: dispute.status,
			reason: dispute.reason ?? null,
			updated_at: new Date().toISOString(),
		})
		.eq("stripe_dispute_id", dispute.id);

	const won = dispute.status === "won";
	if (won) {
		await admin
			.from("payment_intents")
			.update({
				status: "succeeded",
				updated_at: new Date().toISOString(),
			})
			.eq("id", paymentIntent.id);
		if (paymentIntent.milestone_id) {
			await admin
				.from("job_milestones")
				.update({
					status: "paid",
					updated_at: new Date().toISOString(),
				})
				.eq("id", paymentIntent.milestone_id);
			}
	}

	await notifyDisputeParties(
		admin,
		paymentIntent.job_id,
		"stripe_dispute_closed",
		"Payment dispute resolved",
		won
			? "A payment dispute for this job was closed in your favour. The payment remains with you."
			: "A payment dispute for this job was closed. Please check the Stripe Dashboard for details.",
	);
}

async function handleChargeRefunded(admin: any, event: Stripe.Event) {
	const charge = event.data.object as Stripe.Charge;
	const stripePiId =
		typeof charge.payment_intent === "string"
			? charge.payment_intent
			: charge.payment_intent?.id;
	if (!stripePiId) return;

	const { data: piRow } = await admin
		.from("payment_intents")
		.select("id, amount, milestone_id")
		.eq("stripe_payment_intent_id", stripePiId)
		.maybeSingle();
	if (!piRow) return;

	const amountCharged = charge.amount;
	const amountRefunded = charge.amount_refunded ?? 0;
	const isFullRefund = amountRefunded >= amountCharged;

	await admin
		.from("payment_intents")
		.update({
			status: isFullRefund ? "refunded" : "partially_refunded",
			updated_at: new Date().toISOString(),
		})
		.eq("id", piRow.id);

	if (piRow.milestone_id != null && isFullRefund) {
		await admin
			.from("job_milestones")
			.update({
				status: "refunded",
				updated_at: new Date().toISOString(),
			})
			.eq("id", piRow.milestone_id);
	}

	try {
		const refunds = await stripe.refunds.list({ charge: charge.id });
		for (const r of refunds.data) {
			await admin
				.from("refunds")
				.upsert(
					{
						payment_intent_id: piRow.id,
						stripe_refund_id: r.id,
						amount: (r.amount ?? 0) / 100,
						reason: r.reason ?? null,
						updated_at: new Date().toISOString(),
					},
					{ onConflict: "stripe_refund_id" },
				);
		}
	} catch (e) {
		console.warn("[webhook] charge.refunded: could not sync refunds table", e);
	}
}

async function handlePayoutPaid(admin: any, event: Stripe.Event) {
	const payout = event.data.object as Stripe.Payout;

	// Log payout (you may want to create a payouts table)
	console.log("Payout paid:", payout.id, payout.amount);
}

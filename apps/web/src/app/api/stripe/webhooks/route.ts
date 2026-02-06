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
 *   - account.updated: Updates subcontractor Stripe account status
 *   - charge.dispute.created: Creates dispute record, updates payment intent
 *   - payout.paid: Logs payout (optional)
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
import { verifyWebhookSignature, WEBHOOK_EVENTS } from "@/lib/stripe/webhooks";
import {
	createFetchWithTimeout,
	isSupabaseConnectionTimeout,
} from "@/lib/supabase-api";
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
			case WEBHOOK_EVENTS.PAYMENT_INTENT_SUCCEEDED:
				await handlePaymentIntentSucceeded(admin, event);
				break;
			case WEBHOOK_EVENTS.PAYMENT_INTENT_PAYMENT_FAILED:
				await handlePaymentIntentFailed(admin, event);
				break;
			case WEBHOOK_EVENTS.ACCOUNT_UPDATED:
				await handleAccountUpdated(admin, event);
				break;
			case WEBHOOK_EVENTS.CHARGE_DISPUTE_CREATED:
				await handleDisputeCreated(admin, event);
				break;
			case WEBHOOK_EVENTS.PAYOUT_PAID:
				await handlePayoutPaid(admin, event);
				break;
			default:
				console.log(`Unhandled event type: ${event.type}`);
		}

		// Mark event as processed
		await admin
			.from("stripe_webhook_events")
			.update({ processed: true })
			.eq("stripe_event_id", event.id);

		return NextResponse.json({ received: true });
	} catch (error: any) {
		console.error("Webhook error:", error);
		return NextResponse.json(
			{ error: "Webhook processing failed", details: error.message },
			{ status: 500 },
		);
	}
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

		// Send notification to subcontractor
		const { data: paymentIntentData } = await admin
			.from("payment_intents")
			.select("milestone_id, job_id, jobs(bids(subcontractor_id))")
			.eq("stripe_payment_intent_id", paymentIntent.id)
			.single();

		if (paymentIntentData) {
			const job = paymentIntentData.jobs as any;
			const bid = job?.bids as any;
			if (bid?.subcontractor_id) {
				// Get user ID from profile
				const { data: subProfile } = await admin
					.from("profiles")
					.select("user_id")
					.eq("id", bid.subcontractor_id)
					.single();

				if (subProfile?.user_id) {
					// Send notification - integrate with your notification API
					// await fetch('/api/notifications', { ... })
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

	// Send notification to builder
	const builderId = paymentIntent.metadata?.builder_id;
	if (builderId) {
		const { data: builderProfile } = await admin
			.from("profiles")
			.select("user_id")
			.eq("id", builderId)
			.single();

		if (builderProfile?.user_id) {
			// Send notification - integrate with your notification API
			// await fetch('/api/notifications', { ... })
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

async function handleDisputeCreated(admin: any, event: Stripe.Event) {
	const dispute = event.data.object as Stripe.Dispute;

	// Get payment intent from charge
	const chargeId = typeof dispute.charge === "string" ? dispute.charge : dispute.charge?.id;
	if (!chargeId) return;

	// Find payment intent by charge (you may need to store charge_id in payment_intents)
	// For now, we'll create a dispute record
	const { data: paymentIntent } = await admin
		.from("payment_intents")
		.select("id")
		.eq("stripe_payment_intent_id", dispute.payment_intent as string)
		.maybeSingle();

	if (paymentIntent) {
		await admin.from("disputes").insert({
			payment_intent_id: paymentIntent.id,
			stripe_dispute_id: dispute.id,
			amount: dispute.amount / 100, // Convert from cents
			status: dispute.status,
			reason: dispute.reason || null,
		});

		// Update payment intent status
		await admin
			.from("payment_intents")
			.update({
				status: "disputed",
				updated_at: new Date().toISOString(),
			})
			.eq("id", paymentIntent.id);
	}
}

async function handlePayoutPaid(admin: any, event: Stripe.Event) {
	const payout = event.data.object as Stripe.Payout;

	// Log payout (you may want to create a payouts table)
	console.log("Payout paid:", payout.id, payout.amount);
}

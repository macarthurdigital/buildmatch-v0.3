/**
 * POST /api/stripe/payment-intents/capture
 *
 * Captures a previously authorized PaymentIntent when the builder confirms payment.
 * Updates the milestone status to 'paid' and sends notification to the subcontractor.
 * Called when builder clicks "Pay Now" for an approved milestone.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST body: { payment_intent_id: string }
 * Response:
 *   - 200: { success: true, payment_intent_id: string, status: string }
 *   - 400: { error: "payment_intent_id is required" | "Payment intent cannot be captured. Current status: <status>" }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can capture payment intents" | "Unauthorized: You don't own this payment intent" }
 *   - 404: { error: "Profile not found" | "Payment intent not found" }
 *   - 500: { error: "Failed to capture payment intent", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { canCapturePaymentIntent } from "@/lib/stripe/payment-intents";
import { ensureStripeInvoiceInDepot } from "@/lib/invoices/ensure-stripe-invoice-in-depot";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const body = await req.json();
		const { payment_intent_id } = body;

		if (!payment_intent_id || typeof payment_intent_id !== "string") {
			return NextResponse.json(
				{ error: "payment_intent_id is required" },
				{ status: 400 },
			);
		}

		// Get payment intent from database
		const { data: paymentIntent, error: intentError } = await admin
			.from("payment_intents")
			.select("*, jobs(builder_id)")
			.eq("stripe_payment_intent_id", payment_intent_id)
			.single();

		if (intentError || !paymentIntent) {
			return NextResponse.json(
				{ error: "Payment intent not found" },
				{ status: 404 },
			);
		}

		// Verify builder owns the job
		const job = paymentIntent.jobs as any;
		if (job.builder_id !== profile.id) {
			return NextResponse.json(
				{ error: "Unauthorized: You don't own this payment intent" },
				{ status: 403 },
			);
		}

		// Verify status can be captured (or confirmed then captured)
		if (!canCapturePaymentIntent(paymentIntent.status)) {
			return NextResponse.json(
				{
					error: `Payment intent cannot be captured. Current status: ${paymentIntent.status}`,
				},
				{ status: 400 },
			);
		}

		// Ensure PaymentIntent is in requires_capture (confirm first if needed)
		let intentToCapture = await stripe.paymentIntents.retrieve(
			payment_intent_id,
		);
		if (intentToCapture.status === "requires_confirmation") {
			intentToCapture = await stripe.paymentIntents.confirm(
				payment_intent_id,
			);
			await admin
				.from("payment_intents")
				.update({
					status: intentToCapture.status,
					updated_at: new Date().toISOString(),
				})
				.eq("id", paymentIntent.id);
		}
		if (intentToCapture.status === "requires_action") {
			return NextResponse.json(
				{
					error:
						"Additional authentication is required for this card. Please complete the verification step and try again.",
					requires_action: true,
				},
				{ status: 400 },
			);
		}
		if (intentToCapture.status !== "requires_capture") {
			return NextResponse.json(
				{
					error: `Payment intent cannot be captured. Current status: ${intentToCapture.status}`,
				},
				{ status: 400 },
			);
		}

		// Capture payment intent in Stripe (same flow for milestone and hourly)
		const isHourly = paymentIntent.milestone_id == null;
		console.log(
			`[Stripe capture] ${isHourly ? "hourly" : "milestone"} pi=${payment_intent_id} → calling Stripe`,
		);
		const capturedIntent = await stripe.paymentIntents.capture(
			payment_intent_id,
		);
		console.log(
			`[Stripe capture] ${isHourly ? "hourly" : "milestone"} pi=${payment_intent_id} → ${capturedIntent.status}`,
		);

		// Update payment intent status and store charge id for refund webhook lookup
		const latestChargeId =
			typeof capturedIntent.latest_charge === "string"
				? capturedIntent.latest_charge
				: capturedIntent.latest_charge?.id ?? null;

		await admin
			.from("payment_intents")
			.update({
				status: capturedIntent.status,
				...(latestChargeId && { stripe_charge_id: latestChargeId }),
				updated_at: new Date().toISOString(),
			})
			.eq("id", paymentIntent.id);

		// Update milestone status to paid only when this is a milestone payment (not hourly)
		if (paymentIntent.milestone_id != null) {
			await admin
				.from("job_milestones")
				.update({
					status: "paid",
					paid_at: new Date().toISOString(),
					updated_at: new Date().toISOString(),
				})
				.eq("id", paymentIntent.milestone_id);
		}

		// Ensure invoice is stored for Invoices tab (idempotent; also runs on webhook)
		if (capturedIntent.status === "succeeded") {
			try {
				await ensureStripeInvoiceInDepot(admin, capturedIntent.id);
			} catch (e) {
				console.error("[Stripe capture] ensureStripeInvoiceInDepot failed:", e);
				// Don't fail the request; payment succeeded and webhook may still run
			}
		}

		// Consume one-time referral discount from builder profile on first payment
		await admin
			.from("profiles")
			.update({
				next_commission_discount_multiplier: null,
				next_commission_discount_reason: null,
			})
			.eq("id", job.builder_id)
			.not("next_commission_discount_multiplier", "is", null);

		// Subcontractor notification: resolve from milestone (fixed) or from accepted bid (hourly)
		try {
			let subcontractorId: string | null = null;
			if (paymentIntent.milestone_id != null) {
				const { data: milestone } = await admin
					.from("job_milestones")
					.select("jobs(bids(subcontractor_id))")
					.eq("id", paymentIntent.milestone_id)
					.single();
				const bid = (milestone as any)?.jobs?.bids;
				subcontractorId = bid?.subcontractor_id ?? null;
			} else {
				const { data: bid } = await admin
					.from("bids")
					.select("subcontractor_id")
					.eq("job_id", paymentIntent.job_id)
					.eq("status", "accepted")
					.maybeSingle();
				subcontractorId = bid?.subcontractor_id ?? null;
			}
			if (subcontractorId) {
				// Send notification - integrate with your notification API
				// await fetch('/api/notifications', { ... })
			}
		} catch (notifError) {
			console.error("Error sending notification:", notifError);
		}

		return NextResponse.json({
			success: true,
			payment_intent_id: capturedIntent.id,
			status: capturedIntent.status,
		});
	} catch (error: any) {
		// Handle NextResponse errors from getAuthenticatedUser
		if (error instanceof NextResponse) {
			return error;
		}

		console.error("Error capturing payment intent:", error);
		return NextResponse.json(
			{
				error: "Failed to capture payment intent",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

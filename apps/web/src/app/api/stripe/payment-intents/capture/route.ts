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

		// Capture payment intent in Stripe
		const capturedIntent = await stripe.paymentIntents.capture(
			payment_intent_id,
		);

		// Update payment intent status
		await admin
			.from("payment_intents")
			.update({
				status: capturedIntent.status,
				updated_at: new Date().toISOString(),
			})
			.eq("id", paymentIntent.id);

		// Update milestone status to paid
		await admin
			.from("job_milestones")
			.update({
				status: "paid",
				paid_at: new Date().toISOString(),
				updated_at: new Date().toISOString(),
			})
			.eq("id", paymentIntent.milestone_id);

		// Consume one-time referral discount from builder profile on first payment
		// The discount is consumed when the builder completes their first payment after receiving the reward
		await admin
			.from("profiles")
			.update({
				next_commission_discount_multiplier: null,
				next_commission_discount_reason: null,
			})
			.eq("id", job.builder_id)
			.not("next_commission_discount_multiplier", "is", null);

		// Send notification to subcontractor (you may want to use your notification system)
		// This is a placeholder - integrate with your notification system
		try {
			const { data: milestone } = await admin
				.from("job_milestones")
				.select("jobs(bids(subcontractor_id))")
				.eq("id", paymentIntent.milestone_id)
				.single();

			if (milestone) {
				const bid = (milestone.jobs as any)?.bids as any;
				if (bid?.subcontractor_id) {
					// Send notification - integrate with your notification API
					// await fetch('/api/notifications', { ... })
				}
			}
		} catch (notifError) {
			console.error("Error sending notification:", notifError);
			// Don't fail the request if notification fails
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

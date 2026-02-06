/**
 * POST /api/stripe/payment-intents/cancel
 *
 * Cancels a PaymentIntent when a milestone is disputed or rejected.
 * Updates the payment_intents table status and handles edge cases.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST body: { payment_intent_id: string }
 * Response:
 *   - 200: { success: true, payment_intent_id: string, status: string }
 *   - 400: { error: "payment_intent_id is required" | "Payment intent cannot be canceled. Current status: <status>" }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can cancel payment intents" | "Unauthorized: You don't own this payment intent" }
 *   - 404: { error: "Profile not found" | "Payment intent not found" }
 *   - 500: { error: "Failed to cancel payment intent", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { canCancelPaymentIntent } from "@/lib/stripe/payment-intents";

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

		// Verify status can be canceled
		if (!canCancelPaymentIntent(paymentIntent.status)) {
			return NextResponse.json(
				{
					error: `Payment intent cannot be canceled. Current status: ${paymentIntent.status}`,
				},
				{ status: 400 },
			);
		}

		// Cancel payment intent in Stripe
		const canceledIntent = await stripe.paymentIntents.cancel(
			payment_intent_id,
		);

		// Update payment intent status in database
		await admin
			.from("payment_intents")
			.update({
				status: canceledIntent.status,
				updated_at: new Date().toISOString(),
			})
			.eq("id", paymentIntent.id);

		return NextResponse.json({
			success: true,
			payment_intent_id: canceledIntent.id,
			status: canceledIntent.status,
		});
	} catch (error: any) {
		// Handle NextResponse errors from getAuthenticatedUser
		if (error instanceof NextResponse) {
			return error;
		}

		console.error("Error canceling payment intent:", error);
		return NextResponse.json(
			{
				error: "Failed to cancel payment intent",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

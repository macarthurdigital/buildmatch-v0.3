/**
 * POST /api/stripe/refunds/create
 *
 * Creates a full or partial refund for a captured payment. Builder-only.
 * Updates payment_intent status and optionally milestone status (full refund).
 *
 * Authentication: Requires Bearer token (Supabase JWT), builder role
 * Request: POST body: { payment_intent_id: string, amount?: number, reason?: string }
 *   - payment_intent_id: Stripe PaymentIntent id (same as capture/cancel)
 *   - amount: optional; refund amount in dollars. Omit for full refund.
 *   - reason: optional; stored for audit (e.g. "requested_by_customer", "duplicate")
 * Response:
 *   - 200: { success: true, refund_id: string, amount: number }
 *   - 400: { error: "..." }
 *   - 403: { error: "..." }
 *   - 404: { error: "Payment intent not found" }
 *   - 500: { error: "Failed to create refund", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { ensureStripeRefundInDepot } from "@/lib/invoices/ensure-stripe-refund-in-depot";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { executeRefund } from "@/lib/stripe/execute-refund";
import { stripe } from "@/lib/stripe/server";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const body = await req.json();
		const {
			payment_intent_id,
			amount: amountDollars,
			reason,
		} = body as {
			payment_intent_id?: string;
			amount?: number;
			reason?: string;
		};

		if (!payment_intent_id || typeof payment_intent_id !== "string") {
			return NextResponse.json(
				{ error: "payment_intent_id is required" },
				{ status: 400 },
			);
		}

		const { data: paymentIntent, error: intentError } = await admin
			.from("payment_intents")
			.select("id, job_id")
			.eq("stripe_payment_intent_id", payment_intent_id)
			.single();

		if (intentError || !paymentIntent) {
			return NextResponse.json(
				{ error: "Payment intent not found" },
				{ status: 404 },
			);
		}

		const { data: job } = await admin
			.from("jobs")
			.select("builder_id")
			.eq("id", paymentIntent.job_id)
			.single();

		if (!job || job.builder_id !== profile.id) {
			return NextResponse.json(
				{ error: "Unauthorized: You don't own this payment intent" },
				{ status: 403 },
			);
		}

		const result = await executeRefund(admin, stripe, {
			stripe_payment_intent_id: payment_intent_id,
			amount_dollars: amountDollars ?? null,
			reason: reason ?? null,
			sendSubEmail: true,
		});

		try {
			await ensureStripeRefundInDepot(admin, result.refund_id);
		} catch (e) {
			console.error("[refunds/create] ensureStripeRefundInDepot failed:", e);
		}

		return NextResponse.json({
			success: true,
			refund_id: result.refund_id,
			amount: result.amount,
		});
	} catch (error: unknown) {
		if (error instanceof NextResponse) {
			return error;
		}
		const err = error as Error;
		const message = err?.message ?? String(error);
		if (message.includes("Payment intent not found")) {
			return NextResponse.json(
				{ error: "Payment intent not found" },
				{ status: 404 },
			);
		}
		if (
			message.includes("cannot be refunded") ||
			message.includes("amount must be") ||
			message.includes("cannot exceed")
		) {
			return NextResponse.json({ error: message }, { status: 400 });
		}
		if (message.includes("No charge found")) {
			return NextResponse.json({ error: message }, { status: 400 });
		}
		console.error("Error creating refund:", error);
		return NextResponse.json(
			{
				error: "Failed to create refund",
				details: message,
			},
			{ status: 500 },
		);
	}
}

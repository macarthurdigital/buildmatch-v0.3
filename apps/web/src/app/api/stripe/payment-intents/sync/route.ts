/**
 * GET /api/stripe/payment-intents/sync
 *
 * Fetches the current PaymentIntent status from Stripe and syncs it into the DB.
 * Use this to recover from missed webhooks (e.g. the intent succeeded in Stripe
 * but the DB still shows requires_capture).
 *
 * Authentication: Requires Bearer token (Supabase JWT). Caller must be the job's
 * builder or the job's accepted subcontractor.
 * Request: GET ?stripe_payment_intent_id=<id>
 * Response:
 *   - 200: { status: string }
 *   - 400: { error: "stripe_payment_intent_id query param is required" }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Unauthorized: You don't have access to this payment intent" }
 *   - 404: { error: "Payment intent not found" }
 *   - 500: { error: "Failed to sync payment intent" }
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { syncPaymentIntentFromStripe } from "@/lib/stripe/sync-payment-intent";

export async function GET(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req);

		const stripePaymentIntentId = req.nextUrl.searchParams.get(
			"stripe_payment_intent_id",
		);
		if (!stripePaymentIntentId) {
			return NextResponse.json(
				{ error: "stripe_payment_intent_id query param is required" },
				{ status: 400 },
			);
		}

		// Load PI row to check access
		const { data: piRow } = await admin
			.from("payment_intents")
			.select("job_id, milestone_id")
			.eq("stripe_payment_intent_id", stripePaymentIntentId)
			.maybeSingle();

		if (!piRow) {
			return NextResponse.json(
				{ error: "Payment intent not found" },
				{ status: 404 },
			);
		}

		const jobId = piRow.job_id;

		// Verify access: builder or accepted subcontractor
		const { data: job } = await admin
			.from("jobs")
			.select("builder_id")
			.eq("id", jobId)
			.maybeSingle();

		const isBuilder =
			profile.role === "builder" && job?.builder_id === profile.id;

		let isSubcontractor = false;
		if (!isBuilder && profile.role === "subcontractor") {
			const { data: acceptedBid } = await admin
				.from("bids")
				.select("subcontractor_id")
				.eq("job_id", jobId)
				.eq("status", "accepted")
				.maybeSingle();
			isSubcontractor = acceptedBid?.subcontractor_id === profile.id;
		}

		if (!isBuilder && !isSubcontractor) {
			return NextResponse.json(
				{
					error: "Unauthorized: You don't have access to this payment intent",
				},
				{ status: 403 },
			);
		}

		const result = await syncPaymentIntentFromStripe(
			admin,
			stripePaymentIntentId,
		);

		if (!result) {
			return NextResponse.json(
				{ error: "Payment intent not found" },
				{ status: 404 },
			);
		}

		return NextResponse.json({ status: result.status });
	} catch (error: any) {
		if (error instanceof NextResponse) {
			return error;
		}
		console.error("[sync payment intent]", error);
		return NextResponse.json(
			{ error: "Failed to sync payment intent", details: error.message },
			{ status: 500 },
		);
	}
}

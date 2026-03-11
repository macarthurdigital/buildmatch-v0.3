/**
 * GET /api/stripe/payment-intents/[milestoneId]
 *
 * Gets payment intent status and details for a milestone.
 * Returns full details for builders, limited details for subcontractors.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Response:
 *   - 200: { success: true, payment_intent: {...} } or { success: false, payment_intent: null }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Unauthorized: You don't have access to this milestone" }
 *   - 404: { error: "Profile not found" | "Milestone not found" }
 *   - 500: { error: "Failed to fetch payment intent", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { isTerminalStatus } from "@/lib/stripe/payment-intents";
import { syncPaymentIntentFromStripe } from "@/lib/stripe/sync-payment-intent";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ milestoneId: string }> },
) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req);

		const { milestoneId } = await params;

		if (!milestoneId || typeof milestoneId !== "string") {
			return NextResponse.json(
				{ error: "milestoneId is required" },
				{ status: 400 },
			);
		}

		// Get milestone and verify access
		const { data: milestone, error: milestoneError } = await admin
			.from("job_milestones")
			.select("*, jobs!inner(builder_id)")
			.eq("id", milestoneId)
			.single();

		if (milestoneError || !milestone) {
			return NextResponse.json(
				{ error: "Milestone not found" },
				{ status: 404 },
			);
		}

		const job = milestone.jobs as { builder_id: string };
		const jobId = milestone.job_id;

		// Get accepted bid separately (use milestone.job_id; job.id is not selected)
		const { data: acceptedBid } = await admin
			.from("bids")
			.select("subcontractor_id")
			.eq("job_id", jobId)
			.eq("status", "accepted")
			.maybeSingle();

		// Verify user has access to this milestone
		const isBuilder =
			profile.role === "builder" && job.builder_id === profile.id;
		const isSubcontractor =
			profile.role === "subcontractor" &&
			acceptedBid &&
			acceptedBid.subcontractor_id === profile.id;

		if (!isBuilder && !isSubcontractor) {
			return NextResponse.json(
				{ error: "Unauthorized: You don't have access to this milestone" },
				{ status: 403 },
			);
		}

		// Get payment intent if it exists
		const { data: paymentIntent, error: intentError } = await admin
			.from("payment_intents")
			.select(
				`
				id,
				stripe_payment_intent_id,
				status,
				amount,
				application_fee_amount,
				created_at,
				updated_at,
				metadata,
				payment_method_id,
				payment_methods (
					id,
					type,
					last4,
					brand
				)
			`,
			)
			.eq("milestone_id", milestoneId)
			.maybeSingle();

		if (intentError) {
			console.error("Error fetching payment intent:", intentError);
			return NextResponse.json(
				{ error: "Failed to fetch payment intent" },
				{ status: 500 },
			);
		}

		if (!paymentIntent) {
			return NextResponse.json({
				success: false,
				payment_intent: null,
			});
		}

		// If the stored status is non-terminal, fetch live status from Stripe to
		// correct any stale state caused by a missed webhook.
		if (!isTerminalStatus(paymentIntent.status)) {
			const synced = await syncPaymentIntentFromStripe(
				admin,
				paymentIntent.stripe_payment_intent_id,
			);
			if (synced) {
				paymentIntent.status = synced.status;
			}
		}

		// Build response based on user role
		const response: any = {
			success: true,
			payment_intent: {
				id: paymentIntent.id,
				stripe_payment_intent_id: paymentIntent.stripe_payment_intent_id,
				status: paymentIntent.status,
				amount: paymentIntent.amount,
				created_at: paymentIntent.created_at,
				updated_at: paymentIntent.updated_at,
			},
		};

		// Builders get full details including commission
		if (isBuilder) {
			response.payment_intent.application_fee_amount =
				paymentIntent.application_fee_amount;
			response.payment_intent.metadata = paymentIntent.metadata;
			if (paymentIntent.payment_methods) {
				response.payment_intent.payment_method = {
					type: paymentIntent.payment_methods.type,
					last4: paymentIntent.payment_methods.last4,
					brand: paymentIntent.payment_methods.brand,
				};
			}
		}

		// Subcontractors get limited details (no commission breakdown)
		if (isSubcontractor) {
			// Only show net amount (amount - application_fee)
			const netAmount =
				Number(paymentIntent.amount) -
				Number(paymentIntent.application_fee_amount || 0);
			response.payment_intent.net_amount = netAmount;
		}

		return NextResponse.json(response);
	} catch (error: any) {
		// Handle NextResponse errors from getAuthenticatedUser
		if (error instanceof NextResponse) {
			return error;
		}

		console.error("Error fetching payment intent:", error);
		return NextResponse.json(
			{
				error: "Failed to fetch payment intent",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

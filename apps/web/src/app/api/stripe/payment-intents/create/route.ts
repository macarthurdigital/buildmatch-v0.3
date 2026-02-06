/**
 * POST /api/stripe/payment-intents/create
 *
 * Creates a PaymentIntent for a milestone payment using Stripe Connect destination charges.
 * Authorizes the payment (requires_capture) but does not capture it yet.
 * Calculates commission based on job amount, completed jobs count, and referral discounts.
 * Stores the payment intent in the database for tracking.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST body: { milestone_id: string }
 * Response:
 *   - 200: { success: true, payment_intent_id: string, status: string, amount: number, application_fee: number }
 *   - 400: { error: "milestone_id is required" | "Milestone must be approved before creating payment intent" | "No accepted bid found" | "Subcontractor has not completed Stripe onboarding" | "No default payment method found" | "Payment intent already exists for this milestone" }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can create payment intents" | "Unauthorized: You don't own this job" }
 *   - 404: { error: "Profile not found" | "Milestone not found" }
 *   - 500: { error: "Failed to create payment intent", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import {
	getCommissionRateAndFee,
} from "@/lib/commission";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
			selectFields: [
				"stripe_customer_id",
				"default_payment_method_id",
				"next_commission_discount_multiplier",
				"next_commission_discount_reason",
			],
		});

		const body = await req.json();
		const { milestone_id } = body;

		if (!milestone_id || typeof milestone_id !== "string") {
			return NextResponse.json(
				{ error: "milestone_id is required" },
				{ status: 400 },
			);
		}

		// Get milestone and verify it's approved
		const { data: milestone, error: milestoneError } = await admin
			.from("job_milestones")
			.select("*, jobs(*, builder_id)")
			.eq("id", milestone_id)
			.single();

		if (milestoneError || !milestone) {
			return NextResponse.json(
				{ error: "Milestone not found" },
				{ status: 404 },
			);
		}

		// Verify milestone is approved
		if (milestone.status !== "approved") {
			return NextResponse.json(
				{ error: "Milestone must be approved before creating payment intent" },
				{ status: 400 },
			);
		}

		// Verify builder owns the job
		const job = milestone.jobs as any;
		if (job.builder_id !== profile.id) {
			return NextResponse.json(
				{ error: "Unauthorized: You don't own this job" },
				{ status: 403 },
			);
		}

		// Check if payment intent already exists
		const { data: existingIntent } = await admin
			.from("payment_intents")
			.select("id, stripe_payment_intent_id, status")
			.eq("milestone_id", milestone_id)
			.maybeSingle();

		if (existingIntent && existingIntent.status !== "failed") {
			return NextResponse.json(
				{
					error: "Payment intent already exists for this milestone",
					payment_intent_id: existingIntent.stripe_payment_intent_id,
				},
				{ status: 400 },
			);
		}

		// Get job details for commission calculation
		const { data: jobDetails } = await admin
			.from("jobs")
			.select("amount_ex_gst")
			.eq("id", milestone.job_id)
			.single();

		// Get accepted bid to find subcontractor
		const { data: acceptedBid } = await admin
			.from("bids")
			.select("subcontractor_id")
			.eq("job_id", milestone.job_id)
			.eq("status", "accepted")
			.maybeSingle();

		if (!acceptedBid) {
			return NextResponse.json(
				{ error: "No accepted bid found for this job" },
				{ status: 400 },
			);
		}

		// Get subcontractor's Stripe account
		const { data: stripeAccount, error: accountError } = await admin
			.from("stripe_accounts")
			.select("stripe_account_id, charges_enabled, onboarding_status")
			.eq("profile_id", acceptedBid.subcontractor_id)
			.maybeSingle();

		if (accountError || !stripeAccount) {
			return NextResponse.json(
				{
					error:
						"Subcontractor has not completed Stripe onboarding. Please contact them to complete setup.",
				},
				{ status: 400 },
			);
		}

		if (
			stripeAccount.onboarding_status !== "complete" ||
			!stripeAccount.charges_enabled
		) {
			return NextResponse.json(
				{
					error:
						"Subcontractor's Stripe account is not ready to receive payments",
				},
				{ status: 400 },
			);
		}

		// Builder must have a Stripe customer ID (payment methods are attached to it)
		if (!profile.stripe_customer_id) {
			return NextResponse.json(
				{
					error:
						"No payment account found. Please add a payment method to set up your account.",
				},
				{ status: 400 },
			);
		}

		// Get builder's default payment method
		if (!profile.default_payment_method_id) {
			return NextResponse.json(
				{
					error:
						"No default payment method found. Please add a payment method first.",
				},
				{ status: 400 },
			);
		}

		const { data: paymentMethod } = await admin
			.from("payment_methods")
			.select("id, stripe_payment_method_id")
			.eq("stripe_payment_method_id", profile.default_payment_method_id)
			.eq("profile_id", profile.id)
			.maybeSingle();

		if (!paymentMethod) {
			return NextResponse.json(
				{ error: "Default payment method not found" },
				{ status: 400 },
			);
		}

		// Calculate amount in cents
		const amountInCents = Math.round(milestone.amount * 100);

		// Calculate commission
		const jobAmountExGst = jobDetails?.amount_ex_gst || milestone.amount;

		// Get completed jobs count with same builder
		const { count: completedJobsCount } = await admin
			.from("jobs")
			.select("*", { count: "exact", head: true })
			.eq("builder_id", profile.id)
			.eq("status", "completed");

		// Referral discount comes from builder profile (set when referee's first job completes)
		// The discount is a one-time multiplier (e.g., 0.5 = 50% off commission rate)
		const discountMultiplier =
			(profile as any).next_commission_discount_multiplier ?? null;

		const commission = getCommissionRateAndFee(
			amountInCents,
			jobAmountExGst,
			completedJobsCount || 0,
			discountMultiplier,
		);

		// Create and confirm PaymentIntent so it reaches requires_capture.
		// Capture is only allowed when status is requires_capture; confirm authorizes the card.
		const paymentIntent = await stripe.paymentIntents.create({
			amount: amountInCents,
			currency: "aud",
			customer: profile.stripe_customer_id,
			payment_method: paymentMethod.stripe_payment_method_id,
			payment_method_types: ["card"],
			application_fee_amount: commission.applicationFeeInCents,
			on_behalf_of: stripeAccount.stripe_account_id,
			transfer_data: {
				destination: stripeAccount.stripe_account_id,
			},
			confirm: true, // Authorize now so status is requires_capture; "Pay now" will capture
			capture_method: "manual",
			metadata: {
				milestone_id: milestone.id,
				job_id: milestone.job_id,
				builder_id: profile.id,
				subcontractor_id: acceptedBid.subcontractor_id,
				commission_rate: commission.commissionRate.toString(),
				commission_reason: commission.reason,
			},
		});

		// Store payment intent in database
		const { data: storedIntent, error: insertError } = await admin
			.from("payment_intents")
			.insert({
				milestone_id: milestone.id,
				job_id: milestone.job_id,
				stripe_payment_intent_id: paymentIntent.id,
				stripe_account_id: stripeAccount.stripe_account_id,
				amount: amountInCents,
				application_fee_amount: commission.applicationFeeInCents,
				status: paymentIntent.status,
				payment_method_id: paymentMethod.id,
				metadata: {
					commission_rate: commission.commissionRate,
					commission_reason: commission.reason,
					discount_applied: commission.discountApplied,
				},
			})
			.select()
			.single();

		if (insertError) {
			console.error("Error storing payment intent:", insertError);
			// Try to cancel the payment intent if database insert fails
			try {
				await stripe.paymentIntents.cancel(paymentIntent.id);
			} catch (cancelError) {
				console.error("Error canceling payment intent:", cancelError);
			}
			return NextResponse.json(
				{ error: "Failed to store payment intent" },
				{ status: 500 },
			);
		}

		return NextResponse.json({
			success: true,
			payment_intent_id: paymentIntent.id,
			status: paymentIntent.status,
			amount: amountInCents,
			application_fee: commission.applicationFeeInCents,
		});
	} catch (error: any) {
		// Handle NextResponse errors from getAuthenticatedUser
		if (error instanceof NextResponse) {
			return error;
		}

		console.error("Error creating payment intent:", error);
		return NextResponse.json(
			{
				error: "Failed to create payment intent",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

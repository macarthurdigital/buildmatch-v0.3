/**
 * POST /api/stripe/payment-intents/create
 *
 * Creates a PaymentIntent for a milestone payment or hourly job (timesheets) using Stripe Connect.
 * Accepts either milestone_id (fixed-price) or job_id (hourly). Card: authorizes (requires_capture) but does not capture; au_becs_debit: automatic capture.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST body: { milestone_id?: string, job_id?: string } (exactly one required)
 * Response:
 *   - 200: { success: true, payment_intent_id: string, status: string, amount: number, application_fee: number }
 *   - 400: various validation errors
 *   - 401/403/404/500: as before
 */

import { type NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { getCommissionRateAndFee } from "@/lib/commission";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { stripe } from "@/lib/stripe/server";

/** Sum approved time log amount: total_amount, else worker_details, else hours_worked * hourlyRate */
function sumApprovedTimeLogAmount(
	logs: {
		total_amount?: number | null;
		worker_details?: unknown;
		hours_worked?: number;
	}[],
	hourlyRate: number,
): number {
	return logs.reduce((sum, l) => {
		if (l.total_amount != null) return sum + Number(l.total_amount);
		if (Array.isArray(l.worker_details)) {
			return (
				sum +
				(l.worker_details as { rate?: number; hours?: number }[]).reduce(
					(s, w) => s + (w.rate ?? 0) * (w.hours ?? 0),
					0,
				)
			);
		}
		return sum + (l.hours_worked ?? 0) * hourlyRate;
	}, 0);
}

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
		const { milestone_id, job_id } = body;

		const hasMilestone =
			milestone_id != null && typeof milestone_id === "string";
		const hasJob = job_id != null && typeof job_id === "string";
		if (hasMilestone === hasJob) {
			return NextResponse.json(
				{ error: "Provide exactly one of milestone_id or job_id" },
				{ status: 400 },
			);
		}

		let jobId: string;
		let amountInCents: number;
		let jobAmountExGst: number;
		let acceptedBid: { subcontractor_id: string };
		let milestoneId: string | null;

		if (hasMilestone) {
			// --- Milestone path (existing) ---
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
			if (milestone.status !== "approved") {
				return NextResponse.json(
					{
						error: "Milestone must be approved before creating payment intent",
					},
					{ status: 400 },
				);
			}
			const job = milestone.jobs as { builder_id: string };
			if (job.builder_id !== profile.id) {
				return NextResponse.json(
					{ error: "Unauthorized: You don't own this job" },
					{ status: 403 },
				);
			}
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
			const { data: jobDetails } = await admin
				.from("jobs")
				.select("amount_ex_gst")
				.eq("id", milestone.job_id)
				.single();
			const { data: bid } = await admin
				.from("bids")
				.select("subcontractor_id")
				.eq("job_id", milestone.job_id)
				.eq("status", "accepted")
				.maybeSingle();
			if (!bid) {
				return NextResponse.json(
					{ error: "No accepted bid found for this job" },
					{ status: 400 },
				);
			}
			jobId = milestone.job_id;
			acceptedBid = bid;
			amountInCents = Math.round(milestone.amount * 100);
			jobAmountExGst = jobDetails?.amount_ex_gst ?? milestone.amount;
			milestoneId = milestone.id;
		} else {
			// --- Hourly path ---
			const { data: job, error: jobError } = await admin
				.from("jobs")
				.select("id, builder_id, status, amount_ex_gst")
				.eq("id", job_id)
				.single();
			if (jobError || !job) {
				return NextResponse.json({ error: "Job not found" }, { status: 404 });
			}
			if (job.builder_id !== profile.id) {
				return NextResponse.json(
					{ error: "Unauthorized: You don't own this job" },
					{ status: 403 },
				);
			}
			const { data: bid } = await admin
				.from("bids")
				.select("subcontractor_id, pricing_type, hourly_rate")
				.eq("job_id", job_id)
				.eq("status", "accepted")
				.maybeSingle();
			const pt = (bid as { pricing_type?: string })?.pricing_type;
			if (!bid || (pt !== "hourly" && pt !== "cost_plus")) {
				return NextResponse.json(
					{ error: "No accepted hourly or cost-plus bid found for this job" },
					{ status: 400 },
				);
			}
			if (job.status !== "completed") {
				return NextResponse.json(
					{ error: "Job must be completed before paying for timesheets" },
					{ status: 400 },
				);
			}
			const { data: timeLogs } = await admin
				.from("time_logs")
				.select("total_amount, worker_details, hours_worked")
				.eq("job_id", job_id)
				.eq("status", "approved");
			const approvedLogs = timeLogs ?? [];
			const hourlyRate = Number(
				(bid as { hourly_rate?: number }).hourly_rate ?? 0,
			);
			const totalAmount = sumApprovedTimeLogAmount(approvedLogs, hourlyRate);
			if (totalAmount <= 0 || approvedLogs.length === 0) {
				return NextResponse.json(
					{ error: "No approved timesheets to pay for this job" },
					{ status: 400 },
				);
			}
			const { data: existingHourly } = await admin
				.from("payment_intents")
				.select("id, stripe_payment_intent_id, status")
				.eq("job_id", job_id)
				.is("milestone_id", null)
				.not("status", "in", "(failed,canceled)")
				.maybeSingle();
			if (existingHourly) {
				return NextResponse.json(
					{
						error: "Payment already created for this job's timesheets",
						payment_intent_id: existingHourly.stripe_payment_intent_id,
					},
					{ status: 400 },
				);
			}
			jobId = job.id;
			acceptedBid = bid;
			amountInCents = Math.round(totalAmount * 100);
			jobAmountExGst = job.amount_ex_gst ?? totalAmount;
			milestoneId = null;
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

		if (!profile.stripe_customer_id) {
			return NextResponse.json(
				{
					error:
						"No payment account found. Please add a payment method to set up your account.",
				},
				{ status: 400 },
			);
		}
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
			.select("id, stripe_payment_method_id, type")
			.eq("stripe_payment_method_id", profile.default_payment_method_id)
			.eq("profile_id", profile.id)
			.maybeSingle();

		if (!paymentMethod) {
			return NextResponse.json(
				{ error: "Default payment method not found" },
				{ status: 400 },
			);
		}

		const allowedTypes = ["card", "au_becs_debit"];
		const pmType = paymentMethod.type as string;
		if (!allowedTypes.includes(pmType)) {
			return NextResponse.json(
				{
					error:
						"Default payment method type is not supported for payments. Please set a card or bank account as default.",
				},
				{ status: 400 },
			);
		}

		const { count: completedJobsCount } = await admin
			.from("jobs")
			.select("*", { count: "exact", head: true })
			.eq("builder_id", profile.id)
			.eq("status", "completed");
		const discountMultiplier =
			(profile as { next_commission_discount_multiplier?: number | null })
				.next_commission_discount_multiplier ?? null;
		const commission = getCommissionRateAndFee(
			amountInCents,
			jobAmountExGst,
			completedJobsCount ?? 0,
			discountMultiplier,
		);

		const metadata: Record<string, string> = {
			job_id: jobId,
			builder_id: profile.id,
			subcontractor_id: acceptedBid.subcontractor_id,
			commission_rate: commission.commissionRate.toString(),
			commission_reason: commission.reason,
		};
		if (milestoneId) metadata.milestone_id = milestoneId;

		// Build PaymentIntent parameters
		const paymentIntentParams: Parameters<
			typeof stripe.paymentIntents.create
		>[0] = {
			amount: amountInCents,
			currency: "aud",
			customer: profile.stripe_customer_id,
			payment_method: paymentMethod.stripe_payment_method_id,
			payment_method_types: [pmType],
			application_fee_amount: commission.applicationFeeInCents,
			on_behalf_of: stripeAccount.stripe_account_id,
			transfer_data: {
				destination: stripeAccount.stripe_account_id,
			},
			confirm: true,
			capture_method: pmType === "au_becs_debit" ? "automatic" : "manual",
			metadata,
		};

		// For au_becs_debit, add mandate_data with customer acceptance
		if (pmType === "au_becs_debit") {
			// Get customer IP and user agent for mandate acceptance
			const forwardedFor = req.headers.get("x-forwarded-for");
			const realIp = req.headers.get("x-real-ip");
			const ipAddress =
				forwardedFor?.split(",")[0]?.trim() || realIp || "127.0.0.1";
			const userAgent = req.headers.get("user-agent") || "";

			// Add mandate_data for BECS Direct Debit (required by Stripe)
			paymentIntentParams.mandate_data = {
				customer_acceptance: {
					type: "online",
					online: {
						ip_address: ipAddress,
						user_agent: userAgent,
					},
				},
			};
		}

		const paymentIntent =
			await stripe.paymentIntents.create(paymentIntentParams);

		const insertPayload: {
			milestone_id: string | null;
			job_id: string;
			stripe_payment_intent_id: string;
			stripe_account_id: string;
			amount: number;
			application_fee_amount: number;
			status: string;
			payment_method_id: string;
			metadata: Record<string, unknown>;
		} = {
			milestone_id: milestoneId,
			job_id: jobId,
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
		};

		const { error: insertError } = await admin
			.from("payment_intents")
			.insert(insertPayload)
			.select()
			.single();

		if (insertError) {
			console.error("Error storing payment intent:", insertError);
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
	} catch (error: unknown) {
		if (error instanceof NextResponse) return error;
		console.error("Error creating payment intent:", error);
		return NextResponse.json(
			{
				error: "Failed to create payment intent",
				details: error instanceof Error ? error.message : String(error),
			},
			{ status: 500 },
		);
	}
}

/**
 * POST /api/refund-requests
 *
 * Subcontractor creates a refund request (reason + amount). Notifies builder (in-app + email).
 * Body: { job_id: string, payment_intent_id: string, amount_dollars: number, reason: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { canRefundPaymentIntent } from "@/lib/stripe/payment-intents";
import { sendTransactionalEmail } from "@/lib/transactional-email";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const body = await req.json();
		const {
			job_id,
			payment_intent_id,
			amount_dollars,
			reason,
		} = body as {
			job_id?: string;
			payment_intent_id?: string;
			amount_dollars?: number;
			reason?: string;
		};

		if (
			!job_id ||
			!payment_intent_id ||
			typeof amount_dollars !== "number" ||
			typeof reason !== "string" ||
			reason.trim() === ""
		) {
			return NextResponse.json(
				{
					error:
						"job_id, payment_intent_id, amount_dollars, and reason (non-empty) are required",
				},
				{ status: 400 },
			);
		}

		// Caller must have accepted bid on this job
		const { data: bid } = await admin
			.from("bids")
			.select("id")
			.eq("job_id", job_id)
			.eq("subcontractor_id", profile.id)
			.eq("status", "accepted")
			.maybeSingle();

		if (!bid) {
			return NextResponse.json(
				{ error: "You do not have an accepted bid on this job" },
				{ status: 403 },
			);
		}

		// Payment intent must belong to this job and be refundable
		const { data: pi, error: piError } = await admin
			.from("payment_intents")
			.select("id, job_id, status, amount")
			.eq("id", payment_intent_id)
			.eq("job_id", job_id)
			.maybeSingle();

		if (piError || !pi) {
			return NextResponse.json(
				{ error: "Payment intent not found or does not belong to this job" },
				{ status: 400 },
			);
		}

		if (!canRefundPaymentIntent(pi.status)) {
			return NextResponse.json(
				{
					error: `This payment cannot be refunded (status: ${pi.status})`,
				},
				{ status: 400 },
			);
		}

		// Remaining refundable amount
		const originalDollars = Number(pi.amount) / 100;
		const { data: existingRefunds } = await admin
			.from("refunds")
			.select("amount")
			.eq("payment_intent_id", pi.id);
		const totalRefunded = (existingRefunds ?? []).reduce(
			(s: number, r: { amount: number }) => s + Number(r.amount),
			0,
		);
		const remainingDollars = Math.max(0, originalDollars - totalRefunded);

		if (amount_dollars <= 0 || amount_dollars > remainingDollars) {
			return NextResponse.json(
				{
					error:
						amount_dollars <= 0
							? "Amount must be greater than zero"
							: "Amount cannot exceed remaining refundable amount",
				},
				{ status: 400 },
			);
		}

		// One pending per payment intent (unique index will also enforce)
		const { data: existingPending } = await admin
			.from("refund_requests")
			.select("id")
			.eq("payment_intent_id", payment_intent_id)
			.eq("status", "pending")
			.maybeSingle();

		if (existingPending) {
			return NextResponse.json(
				{ error: "A refund request is already pending for this payment" },
				{ status: 400 },
			);
		}

		const { data: inserted, error: insertError } = await admin
			.from("refund_requests")
			.insert({
				job_id,
				payment_intent_id: pi.id,
				requested_by_profile_id: profile.id,
				amount_dollars,
				reason: reason.trim(),
				status: "pending",
			})
			.select("id, status")
			.single();

		if (insertError) {
			console.error("[refund-requests] Insert error:", insertError);
			return NextResponse.json(
				{ error: "Failed to create refund request" },
				{ status: 500 },
			);
		}

		// Notify builder (in-app + email)
		const { data: job } = await admin
			.from("jobs")
			.select("builder_id, title")
			.eq("id", job_id)
			.single();

		if (job?.builder_id) {
			const { data: builderProfile } = await admin
				.from("profiles")
				.select("user_id")
				.eq("id", job.builder_id)
				.maybeSingle();

			if (builderProfile?.user_id) {
				const amountStr = amount_dollars.toLocaleString();
				const title = "Refund requested";
				const message = `A subcontractor has requested a refund of $${amountStr} for job "${job.title}". Reason: ${reason.trim().slice(0, 200)}${reason.length > 200 ? "…" : ""}`;
				const link = `/builder/jobs/${job_id}`;

				await admin.from("notifications").insert({
					user_id: builderProfile.user_id,
					type: "refund_requested",
					title,
					message,
					link,
					read: false,
				});

				try {
					await sendTransactionalEmail(admin, {
						recipientUserId: builderProfile.user_id,
						type: "refund_requested",
						title,
						message,
						link,
					});
				} catch (e) {
					console.error("[refund-requests] Email failed:", e);
				}
			}
		}

		return NextResponse.json(
			{ id: inserted.id, status: inserted.status },
			{ status: 201 },
		);
	} catch (error: unknown) {
		if (error instanceof NextResponse) return error;
		console.error("[refund-requests] Error:", error);
		return NextResponse.json(
			{ error: "Failed to create refund request" },
			{ status: 500 },
		);
	}
}

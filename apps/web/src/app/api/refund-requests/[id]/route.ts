/**
 * PATCH /api/refund-requests/[id]
 *
 * Builder responds to a refund request: approve, reject, or adjust amount.
 * Body: { action: "approve" | "reject" | "adjust", adjusted_amount_dollars?: number, response_reason?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { executeRefund } from "@/lib/stripe/execute-refund";
import { stripe } from "@/lib/stripe/server";
import { sendTransactionalEmail } from "@/lib/transactional-email";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const { id: requestId } = await params;

		const body = await req.json();
		const {
			action,
			adjusted_amount_dollars,
			response_reason,
		} = body as {
			action?: string;
			adjusted_amount_dollars?: number;
			response_reason?: string;
		};

		if (
			!action ||
			!["approve", "reject", "adjust"].includes(action)
		) {
			return NextResponse.json(
				{ error: "action must be one of: approve, reject, adjust" },
				{ status: 400 },
			);
		}

		if (action === "adjust") {
			if (
				typeof adjusted_amount_dollars !== "number" ||
				adjusted_amount_dollars <= 0
			) {
				return NextResponse.json(
					{ error: "adjusted_amount_dollars (positive number) is required for adjust" },
					{ status: 400 },
				);
			}
		}

		const { data: refundRequest, error: fetchErr } = await admin
			.from("refund_requests")
			.select(
				"id, job_id, payment_intent_id, requested_by_profile_id, amount_dollars, reason, status",
			)
			.eq("id", requestId)
			.single();

		if (fetchErr || !refundRequest) {
			return NextResponse.json(
				{ error: "Refund request not found" },
				{ status: 404 },
			);
		}

		if (refundRequest.status !== "pending") {
			return NextResponse.json(
				{ error: "This request has already been responded to" },
				{ status: 400 },
			);
		}

		const { data: job } = await admin
			.from("jobs")
			.select("builder_id")
			.eq("id", refundRequest.job_id)
			.single();

		if (!job || job.builder_id !== profile.id) {
			return NextResponse.json(
				{ error: "You are not the builder for this job" },
				{ status: 403 },
			);
		}

		const subProfileId = refundRequest.requested_by_profile_id;
		const { data: subProfile } = await admin
			.from("profiles")
			.select("user_id")
			.eq("id", subProfileId)
			.maybeSingle();

		const now = new Date().toISOString();

		if (action === "reject") {
			await admin
				.from("refund_requests")
				.update({
					status: "rejected",
					builder_response_reason: response_reason?.trim() ?? null,
					responded_at: now,
					responded_by_profile_id: profile.id,
					updated_at: now,
				})
				.eq("id", requestId);

			const title = "Refund request declined";
			const message = response_reason?.trim()
				? `Your refund request for $${refundRequest.amount_dollars.toLocaleString()} was declined. Reason: ${response_reason.trim()}`
				: `Your refund request for $${refundRequest.amount_dollars.toLocaleString()} was declined.`;
			const link = `/subcontractor/jobs/${refundRequest.job_id}`;

			if (subProfile?.user_id) {
				await admin.from("notifications").insert({
					user_id: subProfile.user_id,
					type: "refund_request_rejected",
					title,
					message,
					link,
					read: false,
				});
				try {
					await sendTransactionalEmail(admin, {
						recipientUserId: subProfile.user_id,
						type: "refund_request_rejected",
						title,
						message,
						link,
					});
				} catch (e) {
					console.error("[refund-requests] Rejection email failed:", e);
				}
			}

			return NextResponse.json({
				status: "rejected",
				refund_request_id: requestId,
			});
		}

		// approve or adjust: execute refund then update request and notify sub
		const refundAmount =
			action === "adjust" ? adjusted_amount_dollars! : refundRequest.amount_dollars;

		const result = await executeRefund(admin, stripe, {
			payment_intent_id: refundRequest.payment_intent_id,
			amount_dollars: refundAmount,
			reason:
				action === "adjust"
					? response_reason?.trim() ?? "Adjusted by builder"
					: "Subcontractor refund request approved",
			sendSubEmail: false,
		});

		if (action === "approve") {
			await admin
				.from("refund_requests")
				.update({
					status: "approved",
					responded_at: now,
					responded_by_profile_id: profile.id,
					updated_at: now,
				})
				.eq("id", requestId);
		} else {
			await admin
				.from("refund_requests")
				.update({
					status: "adjusted",
					builder_response_amount_dollars: refundAmount,
					builder_response_reason: response_reason?.trim() ?? null,
					responded_at: now,
					responded_by_profile_id: profile.id,
					updated_at: now,
				})
				.eq("id", requestId);
		}

		const title = "Refund request approved";
		const message =
			action === "adjust"
				? `Your refund request was approved at a different amount: $${result.amount.toLocaleString()}.${response_reason?.trim() ? ` Reason: ${response_reason.trim()}` : ""}`
				: `Your refund request for $${result.amount.toLocaleString()} has been approved. The refund has been processed; you should see it within 5–10 business days.`;
		const link = `/subcontractor/jobs/${refundRequest.job_id}`;

		if (subProfile?.user_id) {
			await admin.from("notifications").insert({
				user_id: subProfile.user_id,
				type: "refund_request_approved",
				title,
				message,
				link,
				read: false,
			});
			try {
				await sendTransactionalEmail(admin, {
					recipientUserId: subProfile.user_id,
					type: "refund_request_approved",
					title,
					message,
					link,
				});
			} catch (e) {
				console.error("[refund-requests] Approval email failed:", e);
			}
		}

		return NextResponse.json({
			status: action === "approve" ? "approved" : "adjusted",
			refund_request_id: requestId,
			refund_id: result.refund_id,
			amount: result.amount,
		});
	} catch (error: unknown) {
		if (error instanceof NextResponse) return error;
		const err = error as Error;
		const msg = err?.message ?? String(error);
		if (
			msg.includes("cannot be refunded") ||
			msg.includes("amount must be") ||
			msg.includes("cannot exceed") ||
			msg.includes("No charge found")
		) {
			return NextResponse.json({ error: msg }, { status: 400 });
		}
		if (msg.includes("Payment intent not found")) {
			return NextResponse.json({ error: msg }, { status: 404 });
		}
		console.error("[refund-requests] PATCH error:", error);
		return NextResponse.json(
			{ error: "Failed to respond to refund request" },
			{ status: 500 },
		);
	}
}

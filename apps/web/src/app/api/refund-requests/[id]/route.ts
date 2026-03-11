/**
 * PATCH /api/refund-requests/[id]
 *
 * Builder: action approve | reject | adjust (adjust = propose only, no refund until sub accepts).
 * Subcontractor: action accept_adjustment | decline_adjustment.
 * Body: { action, adjusted_amount_dollars?, response_reason? }
 */

import { type NextRequest, NextResponse } from "next/server";
import { ensureStripeRefundInDepot } from "@/lib/invoices/ensure-stripe-refund-in-depot";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { executeRefund } from "@/lib/stripe/execute-refund";
import { stripe } from "@/lib/stripe/server";
import { sendTransactionalEmail } from "@/lib/transactional-email";

const BUILDER_ACTIONS = ["approve", "reject", "adjust"] as const;
const SUB_ACTIONS = ["accept_adjustment", "decline_adjustment"] as const;

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id: requestId } = await params;
		const body = await req.json();
		const { action, adjusted_amount_dollars, response_reason } = body as {
			action?: string;
			adjusted_amount_dollars?: number;
			response_reason?: string;
		};

		if (!action) {
			return NextResponse.json(
				{ error: "action is required" },
				{ status: 400 },
			);
		}

		const isSubAction = SUB_ACTIONS.includes(
			action as (typeof SUB_ACTIONS)[number],
		);
		const isBuilderAction = BUILDER_ACTIONS.includes(
			action as (typeof BUILDER_ACTIONS)[number],
		);

		if (!isSubAction && !isBuilderAction) {
			return NextResponse.json(
				{
					error:
						"action must be one of: approve, reject, adjust, accept_adjustment, decline_adjustment",
				},
				{ status: 400 },
			);
		}

		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: isSubAction ? "subcontractor" : "builder",
		});

		if (action === "adjust") {
			if (
				typeof adjusted_amount_dollars !== "number" ||
				adjusted_amount_dollars <= 0
			) {
				return NextResponse.json(
					{
						error:
							"adjusted_amount_dollars (positive number) is required for adjust",
					},
					{ status: 400 },
				);
			}
		}

		const { data: refundRequest, error: fetchErr } = await admin
			.from("refund_requests")
			.select(
				"id, job_id, payment_intent_id, requested_by_profile_id, amount_dollars, reason, status, builder_response_amount_dollars, builder_response_reason",
			)
			.eq("id", requestId)
			.single();

		if (fetchErr || !refundRequest) {
			return NextResponse.json(
				{ error: "Refund request not found" },
				{ status: 404 },
			);
		}

		// --- Subcontractor actions ---
		if (isSubAction) {
			if (refundRequest.status !== "adjustment_proposed") {
				return NextResponse.json(
					{ error: "This request is not awaiting your response" },
					{ status: 400 },
				);
			}
			if (refundRequest.requested_by_profile_id !== profile.id) {
				return NextResponse.json(
					{ error: "You are not the requester for this refund request" },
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

			if (action === "accept_adjustment") {
				const amount =
					Number(refundRequest.builder_response_amount_dollars) ||
					Number(refundRequest.amount_dollars);
				const reason =
					refundRequest.builder_response_reason?.trim() ||
					"Subcontractor accepted builder adjustment";

				const result = await executeRefund(admin, stripe, {
					payment_intent_id: refundRequest.payment_intent_id,
					amount_dollars: amount,
					reason,
					sendSubEmail: false,
				});

				try {
					await ensureStripeRefundInDepot(admin, result.refund_id);
				} catch (e) {
					console.error(
						"[refund-requests] ensureStripeRefundInDepot failed:",
						e,
					);
				}

				await admin
					.from("refund_requests")
					.update({
						status: "adjusted",
						builder_response_amount_dollars: amount,
						builder_response_reason: refundRequest.builder_response_reason,
						responded_at: now,
						updated_at: now,
					})
					.eq("id", requestId);

				const title = "Refund request approved";
				const message = `Your acceptance of the builder's proposal has been processed. You will receive $${result.amount.toLocaleString()} within 5–10 business days.`;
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
					status: "adjusted",
					refund_request_id: requestId,
					refund_id: result.refund_id,
					amount: result.amount,
				});
			}

			// decline_adjustment
			await admin
				.from("refund_requests")
				.update({
					status: "adjustment_declined",
					updated_at: now,
				})
				.eq("id", requestId);

			const declineTitle = "Refund adjustment declined";
			const declineMessage =
				"The subcontractor declined the proposed refund amount. Please contact each other to resolve, then submit a new refund request if needed.";
			const subLink = `/subcontractor/jobs/${refundRequest.job_id}`;
			const builderLink = `/builder/jobs/${refundRequest.job_id}`;

			if (subProfile?.user_id) {
				await admin.from("notifications").insert({
					user_id: subProfile.user_id,
					type: "refund_adjustment_declined",
					title: declineTitle,
					message: declineMessage,
					link: subLink,
					read: false,
				});
				try {
					await sendTransactionalEmail(admin, {
						recipientUserId: subProfile.user_id,
						type: "refund_adjustment_declined",
						title: declineTitle,
						message: declineMessage,
						link: subLink,
					});
				} catch (e) {
					console.error("[refund-requests] Decline email to sub failed:", e);
				}
			}

			const { data: jobRow } = await admin
				.from("jobs")
				.select("builder_id")
				.eq("id", refundRequest.job_id)
				.single();
			let builderUserId: string | null = null;
			if (jobRow?.builder_id) {
				const { data: builderProfile } = await admin
					.from("profiles")
					.select("user_id")
					.eq("id", jobRow.builder_id)
					.maybeSingle();
				builderUserId = builderProfile?.user_id ?? null;
			}
			if (builderUserId) {
				await admin.from("notifications").insert({
					user_id: builderUserId,
					type: "refund_adjustment_declined",
					title: declineTitle,
					message: declineMessage,
					link: builderLink,
					read: false,
				});
				try {
					await sendTransactionalEmail(admin, {
						recipientUserId: builderUserId,
						type: "refund_adjustment_declined",
						title: declineTitle,
						message: declineMessage,
						link: builderLink,
					});
				} catch (e) {
					console.error(
						"[refund-requests] Decline email to builder failed:",
						e,
					);
				}
			}

			return NextResponse.json({
				status: "adjustment_declined",
				refund_request_id: requestId,
			});
		}

		// --- Builder actions ---
		if (refundRequest.status !== "pending") {
			return NextResponse.json(
				{ error: "This request has already been responded to" },
				{ status: 400 },
			);
		}

		const { data: job } = await admin
			.from("jobs")
			.select("builder_id, title")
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
			const jobTitleText = job?.title ? ` for "${job.title}"` : "";
			const message = response_reason?.trim()
				? `Your refund request of $${refundRequest.amount_dollars.toLocaleString()}${jobTitleText} was declined. Reason: ${response_reason.trim()}`
				: `Your refund request of $${refundRequest.amount_dollars.toLocaleString()}${jobTitleText} was declined.`;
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

		if (action === "adjust") {
			// Propose only; do not execute refund
			await admin
				.from("refund_requests")
				.update({
					status: "adjustment_proposed",
					builder_response_amount_dollars: adjusted_amount_dollars!,
					builder_response_reason: response_reason?.trim() ?? null,
					responded_at: now,
					responded_by_profile_id: profile.id,
					updated_at: now,
				})
				.eq("id", requestId);

			const title = "Refund proposal from builder";
			const reasonText = response_reason?.trim()
				? ` Reason: ${response_reason.trim()}`
				: "";
			const jobTitleAdjust = job?.title ? ` for "${job.title}"` : "";
			const message = `The builder proposed a refund of $${adjusted_amount_dollars!.toLocaleString()}${jobTitleAdjust}.${reasonText} You can accept or decline on the job page.`;
			const link = `/subcontractor/jobs/${refundRequest.job_id}`;

			if (subProfile?.user_id) {
				await admin.from("notifications").insert({
					user_id: subProfile.user_id,
					type: "refund_adjustment_proposed",
					title,
					message,
					link,
					read: false,
				});
				try {
					await sendTransactionalEmail(admin, {
						recipientUserId: subProfile.user_id,
						type: "refund_adjustment_proposed",
						title,
						message,
						link,
					});
				} catch (e) {
					console.error(
						"[refund-requests] Adjustment proposed email failed:",
						e,
					);
				}
			}

			return NextResponse.json({
				status: "adjustment_proposed",
				refund_request_id: requestId,
			});
		}

		// approve: execute refund immediately
		const result = await executeRefund(admin, stripe, {
			payment_intent_id: refundRequest.payment_intent_id,
			amount_dollars: refundRequest.amount_dollars,
			reason: "Subcontractor refund request approved",
			sendSubEmail: false,
		});

		try {
			await ensureStripeRefundInDepot(admin, result.refund_id);
		} catch (e) {
			console.error("[refund-requests] ensureStripeRefundInDepot failed:", e);
		}

		await admin
			.from("refund_requests")
			.update({
				status: "approved",
				responded_at: now,
				responded_by_profile_id: profile.id,
				updated_at: now,
			})
			.eq("id", requestId);

		const title = "Refund request approved";
		const jobTitleApprove = job?.title ? ` for "${job.title}"` : "";
		const message = `Your refund request of $${result.amount.toLocaleString()}${jobTitleApprove} has been approved. The refund has been processed; you should see it within 5–10 business days.`;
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
			status: "approved",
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

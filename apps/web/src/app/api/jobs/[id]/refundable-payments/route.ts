/**
 * GET /api/jobs/[id]/refundable-payments
 *
 * Returns payments that the subcontractor can request a refund for (succeeded/partially_refunded,
 * remaining amount > 0, no pending refund request). Subcontractor only.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { canRefundPaymentIntent } from "@/lib/stripe/payment-intents";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const { id: jobId } = await params;

		const { data: bid } = await admin
			.from("bids")
			.select("id")
			.eq("job_id", jobId)
			.eq("subcontractor_id", profile.id)
			.eq("status", "accepted")
			.maybeSingle();

		if (!bid) {
			return NextResponse.json(
				{ error: "You do not have an accepted bid on this job" },
				{ status: 403 },
			);
		}

		const { data: piList } = await admin
			.from("payment_intents")
			.select("id, milestone_id, amount, status")
			.eq("job_id", jobId);

		const refundable = (piList ?? []).filter((pi: { status: string }) =>
			canRefundPaymentIntent(pi.status),
		);
		if (refundable.length === 0) {
			return NextResponse.json({ refundable_payments: [] });
		}

		const piIds = refundable.map((p: { id: string }) => p.id);
		const [refundsRes, pendingRes, milestonesRes] = await Promise.all([
			admin
				.from("refunds")
				.select("payment_intent_id, amount")
				.in("payment_intent_id", piIds),
			admin
				.from("refund_requests")
				.select("payment_intent_id")
				.in("payment_intent_id", piIds)
				.in("status", ["pending", "adjustment_proposed"]),
			admin.from("job_milestones").select("id, title").eq("job_id", jobId),
		]);

		const totalRefundedByPi = new Map<string, number>();
		for (const r of refundsRes.data ?? []) {
			const id = (r as { payment_intent_id: string }).payment_intent_id;
			const amt = Number((r as { amount: number }).amount);
			totalRefundedByPi.set(id, (totalRefundedByPi.get(id) ?? 0) + amt);
		}
		const pendingPiIds = new Set(
			(pendingRes.data ?? []).map(
				(r: { payment_intent_id: string }) => r.payment_intent_id,
			),
		);
		const milestoneById = new Map(
			(milestonesRes.data ?? []).map((m: { id: string; title: string }) => [
				m.id,
				m.title,
			]),
		);

		const refundable_payments: {
			payment_intent_id: string;
			label: string;
			max_refund_dollars: number;
		}[] = [];

		for (const pi of refundable) {
			if (pendingPiIds.has(pi.id)) continue;
			const originalDollars = Number(pi.amount) / 100;
			const total = totalRefundedByPi.get(pi.id) ?? 0;
			const remaining = Math.max(0, originalDollars - total);
			if (remaining <= 0) continue;
			const label =
				pi.milestone_id != null
					? (milestoneById.get(pi.milestone_id) ?? "Milestone payment")
					: "Timesheet payment";
			refundable_payments.push({
				payment_intent_id: pi.id,
				label,
				max_refund_dollars: Math.round(remaining * 100) / 100,
			});
		}

		return NextResponse.json({ refundable_payments });
	} catch (error: unknown) {
		if (error instanceof NextResponse) return error;
		console.error("[refundable-payments] Error:", error);
		return NextResponse.json(
			{ error: "Failed to fetch refundable payments" },
			{ status: 500 },
		);
	}
}

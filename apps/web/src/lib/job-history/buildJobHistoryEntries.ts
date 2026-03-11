import type { JobHistoryEntry, JobHistoryEventType } from "@/lib/types";

export type JobHistoryBid = {
	id: string;
	created_at: string;
	updated_at: string;
	status: string;
	subcontractor_id: string;
};

export type JobHistoryMilestone = {
	id: string;
	title: string;
	created_at: string;
	updated_at: string;
	status: string;
	requested_at: string | null;
	paid_at: string | null;
};

export type JobHistorySiteVisit = {
	id: string;
	created_at: string;
	updated_at: string;
	status: string;
};

export type JobHistoryVariation = {
	id: string;
	title: string;
	created_at: string;
	updated_at: string;
	status: string;
};

export type JobHistoryCompletion = {
	id: string;
	created_at: string;
	updated_at: string;
	approved_at: string | null;
	status: string;
} | null;

export type JobHistoryTimeLog = {
	id: string;
	created_at: string;
	approved_at: string | null;
	status: string;
};

export type JobHistoryPaymentIntent = {
	id: string;
	milestone_id: string | null;
	amount: number;
	updated_at: string;
};

export type JobHistoryRefundRequest = {
	id: string;
	created_at: string;
	responded_at: string | null;
	status: string;
	amount_dollars: number;
	payment_intent_id: string;
};

export type JobHistoryRefund = {
	id: string;
	payment_intent_id: string;
	amount: number;
	created_at: string;
};

export type JobHistoryRawInput = {
	jobCreatedAt: string | null;
	bids: JobHistoryBid[];
	milestones: JobHistoryMilestone[];
	siteVisits: JobHistorySiteVisit[];
	variations: JobHistoryVariation[];
	completion: JobHistoryCompletion;
	timeLogs: JobHistoryTimeLog[];
	/** Only include payment_intents with status succeeded/partially_refunded/refunded */
	paymentIntents: JobHistoryPaymentIntent[];
	refundRequests: JobHistoryRefundRequest[];
	refunds: JobHistoryRefund[];
	/** Maps subcontractor_id → display name */
	nameBySubcontractorId: Map<string, string>;
};

/**
 * Pure function that converts pre-fetched raw job data into a sorted
 * chronological activity timeline. Can run on server or client.
 */
export function buildJobHistoryEntries(
	input: JobHistoryRawInput,
): JobHistoryEntry[] {
	const {
		jobCreatedAt,
		bids,
		milestones,
		siteVisits,
		variations,
		completion,
		timeLogs,
		paymentIntents,
		refundRequests,
		refunds,
		nameBySubcontractorId,
	} = input;

	const result: JobHistoryEntry[] = [];
	const milestoneById = new Map(milestones.map((m) => [m.id, m]));

	if (jobCreatedAt) {
		result.push({
			id: "job-created",
			date: jobCreatedAt,
			type: "job_created",
			description: "Job created",
		});
	}

	for (const b of bids) {
		const name =
			nameBySubcontractorId.get(b.subcontractor_id) ?? "Subcontractor";
		result.push({
			id: `bid-${b.id}-submitted`,
			date: b.created_at,
			type: "bid_submitted",
			description: `Bid submitted by ${name}`,
		});
		if (b.status === "accepted") {
			result.push({
				id: `bid-${b.id}-accepted`,
				date: b.updated_at,
				type: "bid_accepted",
				description: `Bid accepted (${name})`,
			});
		} else if (b.status === "rejected") {
			result.push({
				id: `bid-${b.id}-rejected`,
				date: b.updated_at,
				type: "bid_rejected",
				description: `Bid rejected (${name})`,
			});
		}
	}

	if (milestones.length > 0) {
		const minCreated = milestones.reduce(
			(acc, m) => (acc === null || m.created_at < acc ? m.created_at : acc),
			null as string | null,
		);
		if (minCreated) {
			result.push({
				id: "milestones-created",
				date: minCreated,
				type: "milestones_created",
				description: "Milestones created",
			});
		}
	}

	for (const m of milestones) {
		if (m.status === "work_complete" && (m.requested_at || m.updated_at)) {
			result.push({
				id: `milestone-${m.id}-work-complete`,
				date: m.requested_at ?? m.updated_at,
				type: "milestone_work_complete",
				description: `${m.title} – work complete`,
			});
		}
		if (m.status === "approved") {
			result.push({
				id: `milestone-${m.id}-approved`,
				date: m.updated_at,
				type: "milestone_approved",
				description: `${m.title} – approved`,
			});
		}
	}

	for (const v of siteVisits) {
		result.push({
			id: `site-visit-${v.id}-requested`,
			date: v.created_at,
			type: "site_visit_requested",
			description: "Site visit requested",
		});
		if (v.status === "accepted") {
			result.push({
				id: `site-visit-${v.id}-accepted`,
				date: v.updated_at,
				type: "site_visit_accepted",
				description: "Site visit accepted",
			});
		} else if (v.status === "rejected") {
			result.push({
				id: `site-visit-${v.id}-rejected`,
				date: v.updated_at,
				type: "site_visit_rejected",
				description: "Site visit rejected",
			});
		}
	}

	for (const t of timeLogs) {
		result.push({
			id: `time-log-${t.id}-submitted`,
			date: t.created_at,
			type: "time_log_submitted",
			description: "Timesheet submitted",
		});
		if (t.status === "approved" && t.approved_at) {
			result.push({
				id: `time-log-${t.id}-approved`,
				date: t.approved_at,
				type: "time_log_approved",
				description: "Timesheet approved",
			});
		}
	}

	for (const v of variations) {
		result.push({
			id: `variation-${v.id}-requested`,
			date: v.created_at,
			type: "variation_requested",
			description: `Variation proposed and signed: ${v.title}`,
		});
		if (v.status === "approved") {
			result.push({
				id: `variation-${v.id}-approved`,
				date: v.updated_at,
				type: "variation_approved",
				description: `Variation fully approved by both parties: ${v.title}`,
			});
		} else if (v.status === "rejected") {
			result.push({
				id: `variation-${v.id}-rejected`,
				date: v.updated_at,
				type: "variation_rejected",
				description: `Variation rejected: ${v.title}`,
			});
		}
	}

	for (const pi of paymentIntents) {
		const milestone = pi.milestone_id
			? milestoneById.get(pi.milestone_id)
			: null;
		const date = milestone?.paid_at ?? pi.updated_at;
		const description = milestone?.title ?? "Timesheet payment";
		result.push({
			id: `payment-${pi.id}`,
			date,
			type: "payment",
			description,
			amount: Number(pi.amount) / 100,
		});
	}

	for (const r of refunds) {
		const pi = paymentIntents.find((p) => p.id === r.payment_intent_id);
		const milestone = pi?.milestone_id
			? milestoneById.get(pi.milestone_id)
			: null;
		const label = milestone?.title ?? "Timesheet payment";
		result.push({
			id: `refund-${r.id}`,
			date: r.created_at,
			type: "refund",
			description: `Refund: ${label}`,
			amount: -Number(r.amount),
		});
	}

	for (const rr of refundRequests) {
		result.push({
			id: `refund-request-${rr.id}-requested`,
			date: rr.created_at,
			type: "refund_requested",
			description: "Refund requested by subcontractor",
		});
		if (rr.responded_at) {
			const histType: JobHistoryEventType =
				rr.status === "adjustment_proposed"
					? "refund_proposed"
					: rr.status === "approved" || rr.status === "adjusted"
						? "refund_approved"
						: "refund_declined";
			result.push({
				id: `refund-request-${rr.id}-responded`,
				date: rr.responded_at,
				type: histType,
				description:
					rr.status === "adjustment_proposed"
						? "Refund proposal from builder"
						: rr.status === "approved" || rr.status === "adjusted"
							? "Refund request approved"
							: "Refund request declined",
			});
		}
	}

	if (completion) {
		result.push({
			id: `completion-${completion.id}-requested`,
			date: completion.created_at,
			type: "completion_requested",
			description: "Job completion requested",
		});
		if (completion.status === "approved") {
			const date = completion.approved_at ?? completion.updated_at;
			result.push({
				id: `completion-${completion.id}-approved`,
				date,
				type: "completion_approved",
				description: "Job marked complete",
			});
		}
	}

	result.sort((a, b) => {
		const tA = new Date(a.date).getTime();
		const tB = new Date(b.date).getTime();
		if (tB !== tA) return tB - tA;
		return (a.id ?? "").localeCompare(b.id ?? "");
	});

	return result;
}

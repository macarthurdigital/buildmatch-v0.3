import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { JobHistoryEntry, JobHistoryEventType } from "@/lib/types";
import { logger } from "@/lib/logger";

const sb = supabase as {
	from: (table: string) => ReturnType<typeof supabase.from>;
};

export function useJobHistory(
	jobId: string | undefined,
): { entries: JobHistoryEntry[]; loading: boolean } {
	const [entries, setEntries] = useState<JobHistoryEntry[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!jobId) {
			setEntries([]);
			setLoading(false);
			return;
		}

		const id = jobId;
		let cancelled = false;

		async function fetchHistory() {
			setLoading(true);
			try {
				const [
					jobRes,
					bidsRes,
					milestonesRes,
					siteVisitsRes,
					variationsRes,
					completionRes,
					timeLogsRes,
					piRes,
					refundRequestsRes,
				] = await Promise.all([
					sb.from("jobs").select("created_at").eq("id", id).single(),
					sb
						.from("bids")
						.select("id, created_at, updated_at, status, subcontractor_id")
						.eq("job_id", id)
						.order("created_at", { ascending: true }),
					sb
						.from("job_milestones")
						.select(
							"id, title, created_at, updated_at, status, requested_at, paid_at",
						)
						.eq("job_id", id),
					sb
						.from("site_visit_requests")
						.select("id, created_at, updated_at, status")
						.eq("job_id", id),
					sb
						.from("job_variations")
						.select("id, title, created_at, updated_at, status")
						.eq("job_id", id)
						.order("created_at", { ascending: true }),
					sb
						.from("job_completion_requests")
						.select("id, created_at, updated_at, approved_at, status")
						.eq("job_id", id)
						.maybeSingle(),
					sb
						.from("time_logs")
						.select("id, created_at, approved_at, status")
						.eq("job_id", id),
					sb
						.from("payment_intents")
						.select("id, milestone_id, amount, updated_at")
						.eq("job_id", id)
						.in("status", ["succeeded", "partially_refunded", "refunded"]),
					sb
						.from("refund_requests")
						.select(
							"id, created_at, responded_at, status, amount_dollars, payment_intent_id",
						)
						.eq("job_id", id),
				]);

				const job = jobRes.data as unknown as { created_at: string } | null;
				const bids = (bidsRes.data ?? []) as unknown as {
					id: string;
					created_at: string;
					updated_at: string;
					status: string;
					subcontractor_id: string;
				}[];
				const milestones = (milestonesRes.data ?? []) as unknown as {
					id: string;
					title: string;
					created_at: string;
					updated_at: string;
					status: string;
					requested_at: string | null;
					paid_at: string | null;
				}[];
				const siteVisits = (siteVisitsRes.data ?? []) as unknown as {
					id: string;
					created_at: string;
					updated_at: string;
					status: string;
				}[];
				const variations = (variationsRes.data ?? []) as unknown as {
					id: string;
					title: string;
					created_at: string;
					updated_at: string;
					status: string;
				}[];
				const completion = completionRes.data as unknown as {
					id: string;
					created_at: string;
					updated_at: string;
					approved_at: string | null;
					status: string;
				} | null;
				const timeLogs = (timeLogsRes.data ?? []) as unknown as {
					id: string;
					created_at: string;
					approved_at: string | null;
					status: string;
				}[];
				const pis = (piRes.data ?? []) as unknown as {
					id: string;
					milestone_id: string | null;
					amount: number;
					updated_at: string;
				}[];
				const refundRequests = (refundRequestsRes.data ?? []) as unknown as {
					id: string;
					created_at: string;
					responded_at: string | null;
					status: string;
					amount_dollars: number;
					payment_intent_id: string;
				}[];

				const piIds = pis.map((p) => p.id);
				const refundsRes =
					piIds.length > 0
						? await sb
								.from("refunds")
								.select("id, payment_intent_id, amount, created_at")
								.in("payment_intent_id", piIds)
						: { data: [] };
				const refunds = (refundsRes.data ?? []) as unknown as {
					id: string;
					payment_intent_id: string;
					amount: number;
					created_at: string;
				}[];

				const milestoneById = new Map(milestones.map((m) => [m.id, m]));

				const subIds = [...new Set(bids.map((b) => b.subcontractor_id))];
				const profilesRes =
					subIds.length > 0
						? await sb.from("profiles").select("id, full_name").in("id", subIds)
						: { data: [] };
				const nameByProfileId = new Map(
					((profilesRes.data ?? []) as unknown as { id: string; full_name: string }[]).map(
						(p) => [p.id, p.full_name ?? "Subcontractor"] as const,
					),
				);

				const result: JobHistoryEntry[] = [];

				if (job?.created_at) {
					result.push({
						id: "job-created",
						date: job.created_at,
						type: "job_created",
						description: "Job created",
					});
				}

				for (const b of bids) {
					const name = nameByProfileId.get(b.subcontractor_id) ?? "Subcontractor";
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
						(acc, m) =>
							acc === null || m.created_at < acc ? m.created_at : acc,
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
					if (v.status === "approved") {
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
						description: `Variation requested: ${v.title}`,
					});
					if (v.status === "approved") {
						result.push({
							id: `variation-${v.id}-approved`,
							date: v.updated_at,
							type: "variation_approved",
							description: `Variation approved: ${v.title}`,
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

				for (const pi of pis) {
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
					const pi = pis.find((p) => p.id === r.payment_intent_id);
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
						const date =
							completion.approved_at ?? completion.updated_at;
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

				if (!cancelled) setEntries(result);
			} catch (error) {
				logger.error("Error fetching job history:", error);
				if (!cancelled) setEntries([]);
			} finally {
				if (!cancelled) setLoading(false);
			}
		}

		fetchHistory();
		return () => {
			cancelled = true;
		};
	}, [jobId]);

	return { entries, loading };
}

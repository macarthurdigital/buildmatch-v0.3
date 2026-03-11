import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { buildJobHistoryEntries } from "@/lib/job-history/buildJobHistoryEntries";
import { logger } from "@/lib/logger";
import type { JobHistoryEntry } from "@/lib/types";

const sb = supabase as {
	from: (table: string) => ReturnType<typeof supabase.from>;
};

export function useJobHistory(
	jobId: string | undefined,
	options?: { initialEntries?: JobHistoryEntry[] | null },
): { entries: JobHistoryEntry[]; loading: boolean } {
	const initialEntries = options?.initialEntries ?? null;
	const [entries, setEntries] = useState<JobHistoryEntry[]>(
		initialEntries ?? [],
	);
	const [loading, setLoading] = useState(initialEntries == null);

	useEffect(() => {
		// Skip initial fetch when server provided initial entries.
		if (initialEntries != null) return;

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

				const subIds = [...new Set(bids.map((b) => b.subcontractor_id))];
				const profilesRes =
					subIds.length > 0
						? await sb.from("profiles").select("id, full_name").in("id", subIds)
						: { data: [] };
				const nameBySubcontractorId = new Map(
					(
						(profilesRes.data ?? []) as unknown as {
							id: string;
							full_name: string;
						}[]
					).map((p) => [p.id, p.full_name ?? "Subcontractor"] as const),
				);

				const result = buildJobHistoryEntries({
					jobCreatedAt: job?.created_at ?? null,
					bids,
					milestones,
					siteVisits,
					variations,
					completion,
					timeLogs,
					paymentIntents: pis,
					refundRequests,
					refunds,
					nameBySubcontractorId,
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
	}, [jobId, initialEntries]);

	return { entries, loading };
}

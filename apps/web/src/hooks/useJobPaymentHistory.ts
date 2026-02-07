import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { PaymentHistoryEntry } from "@/lib/types";
import { logger } from "@/lib/logger";

export function useJobPaymentHistory(
	jobId: string | undefined,
): { entries: PaymentHistoryEntry[]; loading: boolean } {
	const [entries, setEntries] = useState<PaymentHistoryEntry[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!jobId) {
			setEntries([]);
			setLoading(false);
			return;
		}

		let cancelled = false;

		async function fetchHistory() {
			setLoading(true);
			try {
				const sb = supabase as {
					from: (table: string) => ReturnType<typeof supabase.from>;
				};

				const { data: piData } = await sb
					.from("payment_intents")
					.select("id, milestone_id, amount, updated_at")
					.eq("job_id", jobId)
					.in("status", ["succeeded", "partially_refunded", "refunded"]);

				const piList = (piData ?? []) as unknown as {
					id: string;
					milestone_id: string | null;
					amount: number;
					updated_at: string;
				}[];

				const piIds = piList.map((p) => p.id);

				const [refundsRes, milestonesRes] = await Promise.all([
					piIds.length > 0
						? sb
								.from("refunds")
								.select("id, payment_intent_id, amount, created_at")
								.in("payment_intent_id", piIds)
						: Promise.resolve({ data: [] }),
					sb
						.from("job_milestones")
						.select("id, title, paid_at")
						.eq("job_id", jobId),
				]);

				const refundsList = (refundsRes.data ?? []) as unknown as {
					id: string;
					payment_intent_id: string;
					amount: number;
					created_at: string;
				}[];

				const milestonesList = (milestonesRes.data ?? []) as unknown as {
					id: string;
					title: string;
					paid_at: string | null;
				}[];

				const milestoneById = new Map(
					milestonesList.map((m) => [m.id, m]),
				);
				const pisById = new Map(piList.map((p) => [p.id, p]));

				const result: PaymentHistoryEntry[] = [];

				for (const pi of piList) {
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

				for (const r of refundsList) {
					const pi = pisById.get(r.payment_intent_id);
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

				result.sort(
					(a, b) =>
						new Date(b.date).getTime() - new Date(a.date).getTime(),
				);

				if (!cancelled) setEntries(result);
			} catch (error) {
				logger.error("Error fetching job payment history:", error);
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

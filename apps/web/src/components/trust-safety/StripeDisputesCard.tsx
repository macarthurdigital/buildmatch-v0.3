"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const STRIPE_DASHBOARD_DISPUTES = "https://dashboard.stripe.com/disputes";

export type StripeDisputeRow = {
	id: string;
	stripe_dispute_id: string;
	amount: number;
	status: string;
	reason: string | null;
	created_at: string;
	updated_at: string;
};

interface StripeDisputesCardProps {
	jobId: string;
	/** "builder" | "subcontractor" for context; both see read-only list */
	role?: "builder" | "subcontractor";
}

export function StripeDisputesCard({ jobId, role = "builder" }: StripeDisputesCardProps) {
	const [disputes, setDisputes] = useState<StripeDisputeRow[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let cancelled = false;

		async function fetchDisputes() {
			const { data: piRows } = await (supabase as any)
				.from("payment_intents")
				.select("id")
				.eq("job_id", jobId);

			if (!piRows?.length || cancelled) {
				if (!cancelled) {
					setDisputes([]);
					setLoading(false);
				}
				return;
			}

			const piIds = piRows.map((r: { id: string }) => r.id);
			const { data: disputeRows } = await (supabase as any)
				.from("disputes")
				.select("id, stripe_dispute_id, amount, status, reason, created_at, updated_at")
				.in("payment_intent_id", piIds)
				.order("updated_at", { ascending: false });

			if (!cancelled) {
				setDisputes((disputeRows ?? []) as StripeDisputeRow[]);
				setLoading(false);
			}
		}

		fetchDisputes();
		return () => {
			cancelled = true;
		};
	}, [jobId]);

	if (loading) {
		return (
			<Card>
				<CardHeader>
					<CardTitle className="text-lg">Payment disputes</CardTitle>
					<CardDescription>Cardholder disputes on payments for this job</CardDescription>
				</CardHeader>
				<CardContent>
					<p className="text-muted-foreground text-sm">Loading…</p>
				</CardContent>
			</Card>
		);
	}

	if (disputes.length === 0) {
		return null;
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">Payment disputes</CardTitle>
				<CardDescription>
					Cardholder (Stripe) disputes on payments for this job. Submit evidence and
					responses in the Stripe Dashboard.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="space-y-3">
					{disputes.map((d) => (
						<div
							key={d.id}
							className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
						>
							<div className="space-y-1">
								<div className="flex items-center gap-2">
									<span className="font-mono text-xs text-muted-foreground">
										{d.stripe_dispute_id}
									</span>
									<Badge variant="secondary" className="text-xs">
										{d.status}
									</Badge>
								</div>
								<p className="text-sm">
									Amount: ${Number(d.amount).toFixed(2)}
									{d.reason ? ` · ${d.reason}` : ""}
								</p>
								<p className="text-muted-foreground text-xs">
									Updated {new Date(d.updated_at).toLocaleDateString()}
								</p>
							</div>
							<a
								href={`${STRIPE_DASHBOARD_DISPUTES}/${d.stripe_dispute_id}`}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
							>
								View in Stripe
								<ExternalLink className="h-4 w-4" />
							</a>
						</div>
					))}
				</div>
			</CardContent>
		</Card>
	);
}

"use client";

import { useEffect, useState } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export interface RefundRequestRow {
	id: string;
	payment_intent_id: string;
	amount_dollars: number;
	reason: string;
	status: string;
	payment_label: string;
	builder_response_amount_dollars?: number | null;
	builder_response_reason?: string | null;
}

interface RefundRequestsSectionProps {
	jobId: string;
	onSuccess?: () => void;
}

export function RefundRequestsSection({ jobId, onSuccess }: RefundRequestsSectionProps) {
	const [requests, setRequests] = useState<RefundRequestRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [respondingId, setRespondingId] = useState<string | null>(null);

	const fetchRequests = async () => {
		if (!jobId) return;
		setLoading(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) return;
			const res = await fetch(
				`/api/jobs/${jobId}/refund-requests?status=all`,
				{ headers: { Authorization: `Bearer ${session.access_token}` } },
			);
			if (!res.ok) return;
			const data = await res.json();
			setRequests(data.refund_requests ?? []);
		} catch {
			// ignore
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchRequests();
	}, [jobId]);

	const proposals = requests.filter((r) => r.status === "adjustment_proposed");
	const declined = requests.filter((r) => r.status === "adjustment_declined");

	const respond = async (
		requestId: string,
		action: "accept_adjustment" | "decline_adjustment",
	) => {
		setRespondingId(requestId);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) {
				toast({ title: "Session expired", variant: "destructive" });
				return;
			}
			const res = await fetch(`/api/refund-requests/${requestId}`, {
				method: "PATCH",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify({ action }),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error ?? "Request failed");
			if (action === "accept_adjustment") {
				toast({
					title: "Refund approved and processed",
					description:
						"You should see the refund within 5–10 business days.",
				});
			} else {
				toast({
					title: "Proposal declined",
					description:
						"Please contact the builder to resolve, then submit a new refund request if needed.",
				});
			}
			fetchRequests();
			onSuccess?.();
		} catch (e) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Something went wrong",
				variant: "destructive",
			});
		} finally {
			setRespondingId(null);
		}
	};

	if (loading || (proposals.length === 0 && declined.length === 0)) {
		return null;
	}

	return (
		<div className="space-y-4 mb-4">
			{proposals.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle>Refund proposal from builder</CardTitle>
						<CardDescription>
							The builder has proposed a different refund amount. You can accept
							or decline.
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						{proposals.map((req) => {
							const proposedAmount = Number(
								req.builder_response_amount_dollars ?? req.amount_dollars,
							);
							return (
								<div
									key={req.id}
									className="rounded-lg border bg-muted/50 p-4 space-y-3"
								>
									<div className="flex flex-wrap items-baseline gap-2">
										<span className="font-medium">
											Your request: ${req.amount_dollars.toLocaleString()}
										</span>
										<span className="text-muted-foreground text-sm">
											— {req.payment_label}
										</span>
									</div>
									<p className="text-sm">
										Builder proposed:{" "}
										<strong>${proposedAmount.toLocaleString()}</strong>
										{req.builder_response_reason && (
											<>
												{" "}
												<span className="text-muted-foreground">
													Reason: {req.builder_response_reason}
												</span>
											</>
										)}
									</p>
									<div className="flex flex-wrap gap-2">
										<Button
											size="sm"
											onClick={() => respond(req.id, "accept_adjustment")}
											disabled={respondingId === req.id}
										>
											{respondingId === req.id ? "Processing…" : "Accept"}
										</Button>
										<Button
											size="sm"
											variant="outline"
											onClick={() => respond(req.id, "decline_adjustment")}
											disabled={respondingId === req.id}
										>
											Decline
										</Button>
									</div>
								</div>
							);
						})}
					</CardContent>
				</Card>
			)}
			{declined.length > 0 && (
				<Alert>
					<AlertTitle>Refund proposal declined</AlertTitle>
					<AlertDescription>
						You declined the builder&apos;s proposed amount. Please contact the
						builder to resolve, then submit a new refund request if needed.
					</AlertDescription>
				</Alert>
			)}
		</div>
	);
}

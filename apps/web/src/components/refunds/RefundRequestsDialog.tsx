"use client";

import { useEffect, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export interface RefundRequestItem {
	id: string;
	payment_intent_id: string;
	requested_by_profile_id: string;
	amount_dollars: number;
	reason: string;
	status: string;
	created_at: string;
	payment_label: string;
	requested_by_name: string;
	builder_response_amount_dollars?: number | null;
	builder_response_reason?: string | null;
	responded_at?: string | null;
}

interface RefundRequestsDialogProps {
	jobId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSuccess?: () => void;
}

export function RefundRequestsDialog({
	jobId,
	open,
	onOpenChange,
	onSuccess,
}: RefundRequestsDialogProps) {
	const [requests, setRequests] = useState<RefundRequestItem[]>([]);
	const [loading, setLoading] = useState(false);
	const [respondingId, setRespondingId] = useState<string | null>(null);
	const [rejectReason, setRejectReason] = useState<Record<string, string>>({});
	const [adjustAmount, setAdjustAmount] = useState<Record<string, string>>({});
	const [adjustReason, setAdjustReason] = useState<Record<string, string>>({});
	const [expandReject, setExpandReject] = useState<string | null>(null);
	const [expandAdjust, setExpandAdjust] = useState<string | null>(null);

	const fetchRequests = async (): Promise<number> => {
		if (!jobId) return 0;
		setLoading(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) return 0;
			const res = await fetch(
				`/api/jobs/${jobId}/refund-requests?status=all`,
				{ headers: { Authorization: `Bearer ${session.access_token}` } },
			);
			if (!res.ok) throw new Error("Failed to load refund requests");
			const data = await res.json();
			const list = data.refund_requests ?? [];
			setRequests(list);
			const pendingCount = list.filter(
				(r: RefundRequestItem) => r.status === "pending",
			).length;
			return pendingCount;
		} catch (e) {
			toast({
				title: "Error",
				description:
					e instanceof Error ? e.message : "Failed to load refund requests",
				variant: "destructive",
			});
			return 0;
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		if (open && jobId) fetchRequests();
	}, [open, jobId]);

	const respond = async (
		requestId: string,
		action: "approve" | "reject" | "adjust",
		payload?: { adjusted_amount_dollars?: number; response_reason?: string },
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
			const body: Record<string, unknown> = { action };
			if (action === "reject" && payload?.response_reason !== undefined)
				body.response_reason = payload.response_reason;
			if (action === "adjust") {
				if (payload?.adjusted_amount_dollars !== undefined)
					body.adjusted_amount_dollars = payload.adjusted_amount_dollars;
				if (payload?.response_reason !== undefined)
					body.response_reason = payload.response_reason;
			}
			const res = await fetch(`/api/refund-requests/${requestId}`, {
				method: "PATCH",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify(body),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error ?? "Request failed");
			toast({
				title:
					action === "reject"
						? "Request declined"
						: action === "adjust"
							? "Proposal sent"
							: "Refund approved",
				description:
					action === "adjust"
						? "Subcontractor can accept or decline on their job page."
						: undefined,
			});
			setRejectReason((prev) => ({ ...prev, [requestId]: "" }));
			setAdjustAmount((prev) => ({ ...prev, [requestId]: "" }));
			setAdjustReason((prev) => ({ ...prev, [requestId]: "" }));
			setExpandReject((prev) => (prev === requestId ? null : prev));
			setExpandAdjust((prev) => (prev === requestId ? null : prev));
			const remaining = await fetchRequests();
			if (remaining === 0) {
				onOpenChange(false);
				onSuccess?.();
			}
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

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Refund requests</DialogTitle>
					<DialogDescription>
						Review and respond to subcontractor refund requests. Accept to
						process at the requested amount, reject to decline, or adjust to
						refund a different amount.
					</DialogDescription>
				</DialogHeader>
				{loading ? (
					<div className="py-6 text-center text-muted-foreground">
						Loading…
					</div>
				) : requests.length === 0 ? (
					<div className="py-6 text-center text-muted-foreground">
						No refund requests.
					</div>
				) : (
					<div className="space-y-4 max-h-[60vh] overflow-y-auto">
						{requests
							.filter((r) => r.status === "adjustment_proposed")
							.map((req) => (
								<div
									key={req.id}
									className="rounded-lg border bg-card p-4 space-y-2"
								>
									<p className="text-sm font-medium">Waiting for response</p>
									<div className="flex flex-wrap items-baseline gap-2 text-sm">
										<span>
											You proposed $
											{Number(
												req.builder_response_amount_dollars ?? req.amount_dollars,
											).toLocaleString()}
											.
										</span>
										{req.builder_response_reason && (
											<span className="text-muted-foreground">
												Reason: {req.builder_response_reason}
											</span>
										)}
									</div>
									<p className="text-sm text-muted-foreground">
										{req.payment_label} — requested by {req.requested_by_name}.
										Waiting for them to accept or decline on their job page.
									</p>
								</div>
							))}
						{requests
							.filter((r) => r.status === "pending")
							.map((req) => (
							<div
								key={req.id}
								className="rounded-lg border bg-card p-4 space-y-3"
							>
								<div className="flex flex-wrap items-baseline gap-2">
									<span className="font-medium">
										${req.amount_dollars.toLocaleString()}
									</span>
									<span className="text-muted-foreground text-sm">
										— {req.payment_label}
									</span>
								</div>
								<p className="text-sm">
									<strong>Requested by:</strong> {req.requested_by_name}
								</p>
								<p className="text-sm text-muted-foreground">{req.reason}</p>
								<div className="flex flex-wrap gap-2">
									<Button
										size="sm"
										onClick={() => respond(req.id, "approve")}
										disabled={respondingId === req.id}
									>
										{respondingId === req.id ? "Processing…" : "Accept"}
									</Button>
									{expandReject !== req.id ? (
										<Button
											size="sm"
											variant="outline"
											onClick={() => setExpandReject(req.id)}
											disabled={respondingId === req.id}
										>
											Reject
										</Button>
									) : (
										<div className="flex flex-col gap-2 w-full">
											<Label className="text-xs">Reason (optional)</Label>
											<Textarea
												placeholder="Reason for declining"
												value={rejectReason[req.id] ?? ""}
												onChange={(e) =>
													setRejectReason((prev) => ({
														...prev,
														[req.id]: e.target.value,
													}))
												}
												rows={2}
												className="resize-none"
											/>
											<div className="flex gap-2">
												<Button
													size="sm"
													variant="destructive"
													onClick={() =>
														respond(req.id, "reject", {
															response_reason: rejectReason[req.id]?.trim(),
														})
													}
													disabled={respondingId === req.id}
												>
													Confirm reject
												</Button>
												<Button
													size="sm"
													variant="ghost"
													onClick={() => setExpandReject(null)}
												>
													Cancel
												</Button>
											</div>
										</div>
									)}
									{expandAdjust !== req.id ? (
										<Button
											size="sm"
											variant="outline"
											onClick={() => {
												setExpandAdjust(req.id);
												setAdjustAmount((prev) => ({
													...prev,
													[req.id]: String(req.amount_dollars),
												}));
											}}
											disabled={respondingId === req.id}
										>
											Adjust
										</Button>
									) : (
										<div className="flex flex-col gap-2 w-full">
											<div className="grid grid-cols-2 gap-2">
												<div>
													<Label className="text-xs">Amount ($)</Label>
													<Input
														type="number"
														step="0.01"
														min={0.01}
														value={adjustAmount[req.id] ?? ""}
														onChange={(e) =>
															setAdjustAmount((prev) => ({
																...prev,
																[req.id]: e.target.value,
															}))
														}
														placeholder="0.00"
													/>
												</div>
												<div>
													<Label className="text-xs">Reason (optional)</Label>
													<Input
														placeholder="e.g. Partial approval"
														value={adjustReason[req.id] ?? ""}
														onChange={(e) =>
															setAdjustReason((prev) => ({
																...prev,
																[req.id]: e.target.value,
															}))
														}
													/>
												</div>
											</div>
											<div className="flex gap-2">
												<Button
													size="sm"
													onClick={() => {
														const amt = parseFloat(
															adjustAmount[req.id] ?? "0",
														);
														if (
															!Number.isNaN(amt) &&
															amt > 0
														) {
															respond(req.id, "adjust", {
																adjusted_amount_dollars: amt,
																response_reason:
																	adjustReason[req.id]?.trim(),
															});
														} else {
															toast({
																title: "Enter a valid amount",
																variant: "destructive",
															});
														}
													}}
													disabled={respondingId === req.id}
												>
													Send proposal
												</Button>
												<Button
													size="sm"
													variant="ghost"
													onClick={() => setExpandAdjust(null)}
												>
													Cancel
												</Button>
											</div>
										</div>
									)}
								</div>
							</div>
						))}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

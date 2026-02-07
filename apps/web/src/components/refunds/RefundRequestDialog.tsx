"use client";

import { useEffect, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export interface RefundablePayment {
	payment_intent_id: string;
	label: string;
	max_refund_dollars: number;
}

interface RefundRequestDialogProps {
	jobId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSuccess?: () => void;
}

export function RefundRequestDialog({
	jobId,
	open,
	onOpenChange,
	onSuccess,
}: RefundRequestDialogProps) {
	const [payments, setPayments] = useState<RefundablePayment[]>([]);
	const [loadingPayments, setLoadingPayments] = useState(false);
	const [selectedPayment, setSelectedPayment] = useState<RefundablePayment | null>(null);
	const [amount, setAmount] = useState<string>("");
	const [reason, setReason] = useState("");
	const [submitting, setSubmitting] = useState(false);

	useEffect(() => {
		if (!open || !jobId) return;
		setLoadingPayments(true);
		setPayments([]);
		setSelectedPayment(null);
		setAmount("");
		setReason("");
		(async () => {
			try {
				const {
					data: { session },
				} = await supabase.auth.getSession();
				if (!session?.access_token) {
					toast({
						title: "Session expired",
						description: "Please sign in again.",
						variant: "destructive",
					});
					return;
				}
				const res = await fetch(`/api/jobs/${jobId}/refundable-payments`, {
					headers: { Authorization: `Bearer ${session.access_token}` },
				});
				if (!res.ok) {
					const data = await res.json().catch(() => ({}));
					throw new Error(data.error ?? "Failed to load refundable payments");
				}
				const data = await res.json();
				setPayments(data.refundable_payments ?? []);
				if ((data.refundable_payments ?? []).length > 0) {
					setSelectedPayment(data.refundable_payments[0]);
					setAmount(String(data.refundable_payments[0].max_refund_dollars));
				}
			} catch (e) {
				toast({
					title: "Error",
					description: e instanceof Error ? e.message : "Failed to load payments",
					variant: "destructive",
				});
			} finally {
				setLoadingPayments(false);
			}
		})();
	}, [open, jobId]);

	const maxDollars = selectedPayment?.max_refund_dollars ?? 0;
	const amountNum = parseFloat(amount);
	const validAmount =
		!Number.isNaN(amountNum) && amountNum > 0 && amountNum <= maxDollars;
	const canSubmit =
		validAmount &&
		reason.trim().length > 0 &&
		selectedPayment &&
		!submitting;

	const handleSubmit = async () => {
		if (!selectedPayment || !canSubmit) return;
		setSubmitting(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) {
				toast({
					title: "Session expired",
					variant: "destructive",
				});
				return;
			}
			const res = await fetch("/api/refund-requests", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify({
					job_id: jobId,
					payment_intent_id: selectedPayment.payment_intent_id,
					amount_dollars: amountNum,
					reason: reason.trim(),
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error ?? "Request failed");
			toast({
				title: "Refund request sent",
				description: "The builder will be notified and can approve or respond.",
			});
			onOpenChange(false);
			onSuccess?.();
		} catch (e) {
			toast({
				title: "Request failed",
				description: e instanceof Error ? e.message : "Something went wrong",
				variant: "destructive",
			});
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Request a refund</DialogTitle>
					<DialogDescription>
						Select the payment, amount, and provide a reason. The builder will be
						notified and can approve, decline, or suggest a different amount.
					</DialogDescription>
				</DialogHeader>
				{loadingPayments ? (
					<div className="py-6 text-center text-muted-foreground">
						Loading refundable payments…
					</div>
				) : payments.length === 0 ? (
					<div className="py-6 text-center text-muted-foreground">
						No refundable payments for this job, or a refund request is already
						pending.
					</div>
				) : (
					<div className="space-y-4 py-2">
						<div className="space-y-2">
							<Label>Payment</Label>
							<Select
								value={selectedPayment?.payment_intent_id ?? ""}
								onValueChange={(id) => {
									const p = payments.find((x) => x.payment_intent_id === id) ?? null;
									setSelectedPayment(p);
									if (p) setAmount(String(p.max_refund_dollars));
								}}
							>
								<SelectTrigger>
									<SelectValue placeholder="Select payment" />
								</SelectTrigger>
								<SelectContent>
									{payments.map((p) => (
										<SelectItem key={p.payment_intent_id} value={p.payment_intent_id}>
											{p.label} (max ${p.max_refund_dollars.toLocaleString()})
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-2">
							<Label htmlFor="refund-amount">Amount ($)</Label>
							<Input
								id="refund-amount"
								type="number"
								step="0.01"
								min={0.01}
								max={maxDollars}
								value={amount}
								onChange={(e) => setAmount(e.target.value)}
								placeholder="0.00"
							/>
							{selectedPayment && (
								<p className="text-xs text-muted-foreground">
									Maximum: ${maxDollars.toLocaleString()}
								</p>
							)}
						</div>
						<div className="space-y-2">
							<Label htmlFor="refund-reason">Reason (required)</Label>
							<Textarea
								id="refund-reason"
								value={reason}
								onChange={(e) => setReason(e.target.value)}
								placeholder="Explain why you are requesting this refund"
								rows={3}
								className="resize-none"
							/>
						</div>
					</div>
				)}
				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={submitting}
					>
						Cancel
					</Button>
					<Button
						onClick={handleSubmit}
						disabled={!canSubmit}
					>
						{submitting ? "Sending…" : "Send request"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

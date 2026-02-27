"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Copy, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { ExternalInvoice } from "@/lib/types";
import {
	useCreateExternalInvoice,
} from "@/hooks/useExternalJobs";
import { toast } from "sonner";

interface ExternalInvoicesTabProps {
	jobId: string;
	invoices: ExternalInvoice[];
}

export function ExternalInvoicesTab({
	jobId,
	invoices,
}: ExternalInvoicesTabProps) {
	const [dialogOpen, setDialogOpen] = useState(false);
	const [invoiceNumber, setInvoiceNumber] = useState("");
	const [amount, setAmount] = useState("");
	const [gstAmount, setGstAmount] = useState("");
	const [totalIncGst, setTotalIncGst] = useState("");
	const [invoiceDate, setInvoiceDate] = useState(
		() => new Date().toISOString().slice(0, 10),
	);
	const [dueDate, setDueDate] = useState("");
	const [status, setStatus] = useState("draft");

	const createInvoice = useCreateExternalInvoice(jobId, {
		onSuccess: () => {
			toast.success("Invoice created");
			setDialogOpen(false);
			resetForm();
		},
		onError: (e) => toast.error(e.message),
	});

	function resetForm() {
		setInvoiceNumber("");
		setAmount("");
		setGstAmount("");
		setTotalIncGst("");
		setInvoiceDate(new Date().toISOString().slice(0, 10));
		setDueDate("");
		setStatus("draft");
	}

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!invoiceNumber.trim()) {
			toast.error("Invoice number is required");
			return;
		}
		const amt = amount ? Number(amount) : 0;
		const gst = gstAmount ? Number(gstAmount) : 0;
		const total = totalIncGst ? Number(totalIncGst) : amt + gst;
		createInvoice.mutate({
			invoice_number: invoiceNumber.trim(),
			amount: amt,
			gst_amount: gst,
			total_inc_gst: total,
			invoice_date: invoiceDate || new Date().toISOString().slice(0, 10),
			due_date: dueDate || undefined,
			status,
		});
	}

	function copyShareLink(token: string) {
		const url = `${typeof window !== "undefined" ? window.location.origin : ""}/invoice/external/${token}`;
		navigator.clipboard.writeText(url).then(
			() => toast.success("Share link copied to clipboard"),
			() => toast.error("Could not copy link"),
		);
	}

	return (
		<>
			<Card>
				<CardContent className="p-6">
					<div className="mb-4 flex items-center justify-between">
						<h3 className="font-semibold text-lg">Invoices</h3>
						<Button
							size="sm"
							className="gap-2"
							onClick={() => {
								resetForm();
								setDialogOpen(true);
							}}
						>
							<Plus className="h-4 w-4" /> Add invoice
						</Button>
					</div>
					{invoices.length === 0 ? (
						<p className="text-muted-foreground py-8 text-center text-sm">
							No invoices yet. Create an invoice and share the link with your
							client.
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Number</TableHead>
									<TableHead>Date</TableHead>
									<TableHead>Amount</TableHead>
									<TableHead>Total inc. GST</TableHead>
									<TableHead>Status</TableHead>
									<TableHead className="w-[100px]" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{invoices.map((inv) => (
									<TableRow key={inv.id}>
										<TableCell className="font-medium">
											{inv.invoice_number}
										</TableCell>
										<TableCell>
											{format(new Date(inv.invoice_date), "dd MMM yyyy")}
										</TableCell>
										<TableCell>
											${Number(inv.amount).toLocaleString()}
										</TableCell>
										<TableCell>
											${Number(inv.total_inc_gst).toLocaleString()}
										</TableCell>
										<TableCell>
											<span
												className={
													inv.status === "sent"
														? "text-green-600"
														: inv.status === "draft"
															? "text-muted-foreground"
															: ""
												}
											>
												{inv.status}
											</span>
										</TableCell>
										<TableCell>
											<Button
												variant="ghost"
												size="sm"
												className="gap-1"
												onClick={() => copyShareLink(inv.share_token)}
											>
												<Copy className="h-4 w-4" /> Share
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Create invoice</DialogTitle>
					</DialogHeader>
					<form onSubmit={handleSubmit} className="space-y-4">
						<div className="space-y-2">
							<Label htmlFor="inv-number">Invoice number *</Label>
							<Input
								id="inv-number"
								value={invoiceNumber}
								onChange={(e) => setInvoiceNumber(e.target.value)}
								placeholder="INV-001"
								required
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="inv-date">Invoice date</Label>
							<Input
								id="inv-date"
								type="date"
								value={invoiceDate}
								onChange={(e) => setInvoiceDate(e.target.value)}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="inv-due">Due date</Label>
							<Input
								id="inv-due"
								type="date"
								value={dueDate}
								onChange={(e) => setDueDate(e.target.value)}
							/>
						</div>
						<div className="grid grid-cols-3 gap-4">
							<div className="space-y-2">
								<Label htmlFor="inv-amount">Amount ($)</Label>
								<Input
									id="inv-amount"
									type="number"
									min={0}
									step={0.01}
									value={amount}
									onChange={(e) => {
										setAmount(e.target.value);
										if (!gstAmount && !totalIncGst) {
											const v = Number(e.target.value);
											if (!Number.isNaN(v)) setTotalIncGst(String(v));
										}
									}}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="inv-gst">GST ($)</Label>
								<Input
									id="inv-gst"
									type="number"
									min={0}
									step={0.01}
									value={gstAmount}
									onChange={(e) => {
										setGstAmount(e.target.value);
										const a = Number(amount) || 0;
										const g = Number(e.target.value) || 0;
										setTotalIncGst(String(a + g));
									}}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="inv-total">Total inc. GST ($)</Label>
								<Input
									id="inv-total"
									type="number"
									min={0}
									step={0.01}
									value={totalIncGst}
									onChange={(e) => setTotalIncGst(e.target.value)}
								/>
							</div>
						</div>
						<div className="space-y-2">
							<Label>Status</Label>
							<Select value={status} onValueChange={setStatus}>
								<SelectTrigger>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="draft">Draft</SelectItem>
									<SelectItem value="sent">Sent</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => setDialogOpen(false)}
							>
								Cancel
							</Button>
							<Button
								type="submit"
								disabled={createInvoice.isPending}
							>
								{createInvoice.isPending ? "Creating…" : "Create invoice"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}

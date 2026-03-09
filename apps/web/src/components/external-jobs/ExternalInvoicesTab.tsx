"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import {
	CheckCircle2,
	Copy,
	Download,
	Eye,
	Plus,
	Receipt,
	Send,
	Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { calculateGST, formatCurrency } from "@/lib/gst";
import { usePdfDownload } from "@/hooks/usePdfDownload";
import { pdfExportStyles } from "@/lib/pdfExport";
import type { ExternalInvoice, ExternalTimeLog } from "@/lib/types";
import {
	useCreateExternalInvoice,
	useUpdateExternalInvoiceById,
	useDeleteExternalInvoice,
} from "@/hooks/useExternalJobs";
import { toast } from "sonner";

interface LineItem {
	id: string;
	description: string;
	amount: number;
}

interface ExternalInvoicesTabProps {
	jobId: string;
	invoices: ExternalInvoice[];
	timeLogs: ExternalTimeLog[];
	clientName: string;
	clientCompany?: string | null;
	clientEmail?: string | null;
	clientAddress?: string | null;
	hourlyRate?: number;
}

export function ExternalInvoicesTab({
	jobId,
	invoices,
	timeLogs,
	clientName,
	clientCompany,
	clientEmail,
	clientAddress,
	hourlyRate = 0,
}: ExternalInvoicesTabProps) {
	const { profile } = useAuth();
	const { downloadPdf, generating } = usePdfDownload();

	const [showCreate, setShowCreate] = useState(false);
	const [previewInvoice, setPreviewInvoice] = useState<ExternalInvoice | null>(null);
	const [isGstRegistered, setIsGstRegistered] = useState(false);

	const [invoiceNumber, setInvoiceNumber] = useState("");
	const [invoiceDescription, setInvoiceDescription] = useState("");
	const [invoiceDate, setInvoiceDate] = useState(format(new Date(), "yyyy-MM-dd"));
	const [dueDate, setDueDate] = useState("");
	const [lineItems, setLineItems] = useState<LineItem[]>([]);

	const createInvoice = useCreateExternalInvoice(jobId, {
		onSuccess: () => {
			toast.success("Invoice created");
			setShowCreate(false);
			resetForm();
		},
		onError: (e) => toast.error(e.message),
	});
	const updateInvoice = useUpdateExternalInvoiceById(jobId, {
		onSuccess: (_, variables) => {
			toast.success(`Invoice marked as ${variables.status ?? "updated"}`);
		},
		onError: (e) => toast.error(e.message),
	});
	const deleteInvoice = useDeleteExternalInvoice(jobId, {
		onSuccess: () => {
			toast.success("Invoice deleted");
		},
		onError: (e) => toast.error(e.message),
	});

	useEffect(() => {
		if (!profile?.id) return;
		let cancelled = false;
		supabase
			.from("subcontractor_profiles")
			.select("is_gst_registered")
			.eq("profile_id", profile.id)
			.maybeSingle()
			.then(({ data }) => {
				if (!cancelled && data) {
					setIsGstRegistered((data as { is_gst_registered?: boolean }).is_gst_registered ?? false);
				}
			});
		return () => {
			cancelled = true;
		};
	}, [profile?.id]);

	function resetForm() {
		setInvoiceNumber("");
		setInvoiceDescription("");
		setInvoiceDate(format(new Date(), "yyyy-MM-dd"));
		setDueDate("");
		setLineItems([{ id: Date.now().toString(), description: "", amount: 0 }]);
	}

	function generateFromTimesheets() {
		const nextNum = `INV-${String(invoices.length + 1).padStart(3, "0")}`;
		setInvoiceNumber(nextNum);
		setInvoiceDate(format(new Date(), "yyyy-MM-dd"));
		const items: LineItem[] =
			timeLogs.length > 0
				? timeLogs.map((log) => ({
						id: log.id,
						description: `${format(new Date(log.work_date), "dd MMM yyyy")} — ${log.description ?? `${log.hours_worked}hrs worked`}`,
						amount: log.total_amount ?? 0,
					}))
				: [{ id: Date.now().toString(), description: "", amount: 0 }];
		setLineItems(items);
		setShowCreate(true);
	}

	function createBlankInvoice() {
		const nextNum = `INV-${String(invoices.length + 1).padStart(3, "0")}`;
		setInvoiceNumber(nextNum);
		setInvoiceDate(format(new Date(), "yyyy-MM-dd"));
		setLineItems([{ id: Date.now().toString(), description: "", amount: 0 }]);
		setShowCreate(true);
	}

	function addLineItem() {
		setLineItems([...lineItems, { id: Date.now().toString(), description: "", amount: 0 }]);
	}
	function removeLineItem(id: string) {
		if (lineItems.length > 1) setLineItems(lineItems.filter((l) => l.id !== id));
	}
	function updateLineItem(id: string, field: "description" | "amount", value: string) {
		setLineItems(
			lineItems.map((l) =>
				l.id === id
					? { ...l, [field]: field === "amount" ? parseFloat(value) || 0 : value }
					: l,
			),
		);
	}

	const subtotal = lineItems.reduce((s, l) => s + l.amount, 0);
	const gstBreakdown = calculateGST(subtotal, false, isGstRegistered);

	function handleSaveInvoice() {
		if (!invoiceNumber.trim() || subtotal <= 0) {
			toast.error("Invoice number and at least one line item with amount required");
			return;
		}
		createInvoice.mutate({
			invoice_number: invoiceNumber.trim(),
			description: invoiceDescription.trim() || undefined,
			amount: gstBreakdown.exGst,
			gst_amount: gstBreakdown.gstAmount,
			total_inc_gst: gstBreakdown.incGst,
			invoice_date: invoiceDate,
			due_date: dueDate || undefined,
			status: "draft",
			line_items: lineItems,
		});
	}

	function updateStatus(invoiceId: string, status: string) {
		updateInvoice.mutate({ invoiceId, status });
	}

	function copyShareLink(token: string) {
		const url = `${typeof window !== "undefined" ? window.location.origin : ""}/invoice/external/${token}`;
		navigator.clipboard.writeText(url).then(
			() => toast.success("Share link copied to clipboard"),
			() => toast.error("Could not copy link"),
		);
	}

	function getStatusBadge(status: string) {
		switch (status) {
			case "draft":
				return <Badge variant="secondary">Draft</Badge>;
			case "sent":
				return <Badge className="bg-blue-500">Sent</Badge>;
			case "paid":
				return <Badge className="bg-green-500">Paid</Badge>;
			default:
				return <Badge variant="secondary">{status}</Badge>;
		}
	}

	return (
		<div className="space-y-4">
			<div className="flex gap-3 flex-wrap">
				<Button
					onClick={generateFromTimesheets}
					disabled={timeLogs.length === 0}
					className="gap-2"
				>
					<Receipt className="h-4 w-4" />
					Generate from Timesheets
				</Button>
				<Button variant="outline" onClick={createBlankInvoice} className="gap-2">
					<Plus className="h-4 w-4" />
					Blank Invoice
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Receipt className="h-5 w-5" />
						Invoices
					</CardTitle>
					<CardDescription>{invoices.length} invoices created</CardDescription>
				</CardHeader>
				<CardContent>
					{invoices.length === 0 ? (
						<p className="text-center text-muted-foreground py-4">
							No invoices yet. Generate one from your timesheets or create a blank
							invoice.
						</p>
					) : (
						<div className="space-y-3">
							{invoices.map((inv) => {
								const items = Array.isArray(inv.line_items) ? inv.line_items : [];
								return (
									<div key={inv.id} className="border rounded-lg p-4">
										<div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
											<div>
												<div className="flex items-center gap-2 mb-1">
													<span className="font-semibold">
														{inv.invoice_number}
													</span>
													{getStatusBadge(inv.status)}
												</div>
												<p className="text-sm text-muted-foreground">
													{format(new Date(inv.invoice_date), "dd MMM yyyy")}
													{inv.due_date &&
														` • Due: ${format(new Date(inv.due_date), "dd MMM yyyy")}`}
												</p>
												{inv.description && (
													<p className="text-sm mt-1">{inv.description}</p>
												)}
											</div>
											<div className="text-right">
												<p className="font-bold text-lg">
													{formatCurrency(inv.total_inc_gst)}
												</p>
												{inv.gst_amount > 0 && (
													<p className="text-xs text-muted-foreground">
														incl. {formatCurrency(inv.gst_amount)} GST
													</p>
												)}
											</div>
										</div>

										<div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t">
											<Button
												variant="outline"
												size="sm"
												onClick={() => setPreviewInvoice(inv)}
												className="gap-1"
											>
												<Eye className="h-3 w-3" /> Preview
											</Button>
											{inv.share_token && (
												<Button
													variant="outline"
													size="sm"
													onClick={() => copyShareLink(inv.share_token)}
													className="gap-1"
												>
													<Copy className="h-3 w-3" /> Share Link
												</Button>
											)}
											{inv.status === "draft" && (
												<Button
													variant="outline"
													size="sm"
													onClick={() => updateStatus(inv.id, "sent")}
													disabled={updateInvoice.isPending}
													className="gap-1"
												>
													<Send className="h-3 w-3" /> Mark Sent
												</Button>
											)}
											{inv.status === "sent" && (
												<Button
													variant="outline"
													size="sm"
													onClick={() => updateStatus(inv.id, "paid")}
													disabled={updateInvoice.isPending}
													className="gap-1"
												>
													<CheckCircle2 className="h-3 w-3" /> Mark Paid
												</Button>
											)}
											{inv.status === "draft" && (
												<Button
													variant="ghost"
													size="sm"
													onClick={() => deleteInvoice.mutate(inv.id)}
													disabled={deleteInvoice.isPending}
													className="gap-1 text-muted-foreground hover:text-destructive ml-auto"
												>
													<Trash2 className="h-3 w-3" /> Delete
												</Button>
											)}
										</div>
									</div>
								);
							})}
						</div>
					)}
				</CardContent>
			</Card>

			{/* Create Invoice Dialog */}
			<Dialog open={showCreate} onOpenChange={setShowCreate}>
				<DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Create Invoice</DialogTitle>
						<DialogDescription>
							For: {clientName}
							{clientCompany ? ` — ${clientCompany}` : ""}
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-4">
						<div className="grid grid-cols-2 gap-3">
							<div className="space-y-2">
								<Label>Invoice Number *</Label>
								<Input
									value={invoiceNumber}
									onChange={(e) => setInvoiceNumber(e.target.value)}
									placeholder="INV-001"
								/>
							</div>
							<div className="space-y-2">
								<Label>Invoice Date</Label>
								<Input
									type="date"
									value={invoiceDate}
									onChange={(e) => setInvoiceDate(e.target.value)}
								/>
							</div>
						</div>
						<div className="grid grid-cols-2 gap-3">
							<div className="space-y-2">
								<Label>Due Date</Label>
								<Input
									type="date"
									value={dueDate}
									onChange={(e) => setDueDate(e.target.value)}
								/>
							</div>
							<div className="space-y-2">
								<Label>Description</Label>
								<Input
									value={invoiceDescription}
									onChange={(e) => setInvoiceDescription(e.target.value)}
									placeholder="Optional"
								/>
							</div>
						</div>

						<div className="space-y-2">
							<div className="flex items-center justify-between">
								<Label>Line Items</Label>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={addLineItem}
									className="text-xs"
								>
									<Plus className="h-3 w-3 mr-1" /> Add
								</Button>
							</div>
							<div className="space-y-2">
								{lineItems.map((item) => (
									<div key={item.id} className="flex gap-2 items-start">
										<Input
											placeholder="Description"
											value={item.description}
											onChange={(e) =>
												updateLineItem(item.id, "description", e.target.value)
											}
											className="flex-1 text-sm"
										/>
										<Input
											type="number"
											placeholder="$"
											value={item.amount || ""}
											onChange={(e) =>
												updateLineItem(item.id, "amount", e.target.value)
											}
											className="w-28 text-sm"
											min={0}
											step={0.01}
										/>
										{lineItems.length > 1 && (
											<Button
												type="button"
												variant="ghost"
												size="sm"
												onClick={() => removeLineItem(item.id)}
												className="h-10 w-8 p-0 text-muted-foreground hover:text-destructive"
											>
												<Trash2 className="h-4 w-4" />
											</Button>
										)}
									</div>
								))}
							</div>
						</div>

						<Separator />

						<div className="space-y-1 text-sm">
							<div className="flex justify-between">
								<span>Subtotal (ex GST):</span>
								<span className="font-medium">
									{formatCurrency(gstBreakdown.exGst)}
								</span>
							</div>
							{isGstRegistered && (
								<div className="flex justify-between">
									<span>GST (10%):</span>
									<span className="font-medium">
										{formatCurrency(gstBreakdown.gstAmount)}
									</span>
								</div>
							)}
							<div className="flex justify-between font-bold text-base border-t pt-1">
								<span>
									Total{isGstRegistered ? " (inc GST)" : ""}:
								</span>
								<span>{formatCurrency(gstBreakdown.incGst)}</span>
							</div>
						</div>
					</div>

					<DialogFooter>
						<Button variant="outline" onClick={() => setShowCreate(false)}>
							Cancel
						</Button>
						<Button
							onClick={handleSaveInvoice}
							disabled={
								createInvoice.isPending ||
								!invoiceNumber.trim() ||
								subtotal <= 0
							}
						>
							{createInvoice.isPending ? "Saving…" : "Create Invoice"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Invoice Preview Dialog */}
			<Dialog open={!!previewInvoice} onOpenChange={() => setPreviewInvoice(null)}>
				<DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Invoice Preview</DialogTitle>
					</DialogHeader>
					{previewInvoice && (
						<>
							<div
								id="ext-invoice-pdf"
								className="p-8 space-y-6 rounded-lg"
								style={pdfExportStyles.root}
							>
								<div className="flex justify-between items-start">
									<div>
										<h2 className="text-2xl font-bold" style={pdfExportStyles.title}>
											INVOICE
										</h2>
										<p className="mt-1" style={pdfExportStyles.subtleText}>
											{previewInvoice.invoice_number}
										</p>
									</div>
									<div className="text-right text-sm" style={pdfExportStyles.subtleText}>
										<p className="font-semibold" style={pdfExportStyles.title}>
											{profile?.company_name || profile?.full_name}
										</p>
										{profile?.email && <p>{profile.email}</p>}
									</div>
								</div>

								<Separator style={pdfExportStyles.panelBorder} />

								<div className="grid grid-cols-2 gap-6 text-sm">
									<div>
										<p className="font-medium mb-1" style={pdfExportStyles.mutedText}>
											BILL TO
										</p>
										<p className="font-semibold" style={pdfExportStyles.title}>
											{clientName}
										</p>
										{clientCompany && (
											<p style={pdfExportStyles.subtleText}>{clientCompany}</p>
										)}
										{clientEmail && (
											<p style={pdfExportStyles.subtleText}>{clientEmail}</p>
										)}
										{clientAddress && (
											<p style={pdfExportStyles.subtleText}>{clientAddress}</p>
										)}
									</div>
									<div className="text-right">
										<p className="font-medium mb-1" style={pdfExportStyles.mutedText}>
											DETAILS
										</p>
										<p style={pdfExportStyles.subtleText}>
											Date:{" "}
											{format(
												new Date(previewInvoice.invoice_date),
												"dd MMM yyyy",
											)}
										</p>
										{previewInvoice.due_date && (
											<p style={pdfExportStyles.subtleText}>
												Due:{" "}
												{format(
													new Date(previewInvoice.due_date),
													"dd MMM yyyy",
												)}
											</p>
										)}
									</div>
								</div>

								<div
									className="border rounded-lg overflow-hidden"
									style={pdfExportStyles.panelBorder}
								>
									<table className="w-full text-sm">
										<thead style={pdfExportStyles.panelSurface}>
											<tr>
												<th className="text-left p-3 font-medium" style={pdfExportStyles.subtleText}>
													Description
												</th>
												<th
													className="text-right p-3 font-medium"
													style={pdfExportStyles.subtleText}
												>
													Amount
												</th>
											</tr>
										</thead>
										<tbody>
											{(Array.isArray(previewInvoice.line_items)
												? previewInvoice.line_items
												: []
											).map((item: { description?: string; amount?: number }, i: number) => (
												<tr key={i} className="border-t" style={pdfExportStyles.rowBorder}>
													<td className="p-3" style={pdfExportStyles.title}>
														{item.description ?? "-"}
													</td>
													<td className="p-3 text-right" style={pdfExportStyles.title}>
														{formatCurrency(item.amount ?? 0)}
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>

								<div className="flex justify-end">
									<div className="w-64 space-y-1 text-sm">
										<div className="flex justify-between">
											<span style={pdfExportStyles.subtleText}>Subtotal:</span>
											<span style={pdfExportStyles.title}>
												{formatCurrency(previewInvoice.amount)}
											</span>
										</div>
										{previewInvoice.gst_amount > 0 && (
											<div className="flex justify-between">
												<span style={pdfExportStyles.subtleText}>GST (10%):</span>
												<span style={pdfExportStyles.title}>
													{formatCurrency(previewInvoice.gst_amount)}
												</span>
											</div>
										)}
										<div
											className="flex justify-between font-bold text-base border-t pt-2"
											style={pdfExportStyles.panelBorder}
										>
											<span style={pdfExportStyles.title}>Total:</span>
											<span style={pdfExportStyles.title}>
												{formatCurrency(previewInvoice.total_inc_gst)}
											</span>
										</div>
									</div>
								</div>
							</div>

							<DialogFooter className="print:hidden">
								<Button
									variant="outline"
									onClick={() =>
										downloadPdf("ext-invoice-pdf", {
											filename: `${previewInvoice.invoice_number}.pdf`,
										})
									}
									disabled={generating}
									className="gap-2"
								>
									<Download className="h-4 w-4" />
									{generating ? "Generating…" : "Download PDF"}
								</Button>
								{previewInvoice.share_token && (
									<Button
										variant="outline"
										onClick={() => copyShareLink(previewInvoice.share_token)}
										className="gap-2"
									>
										<Copy className="h-4 w-4" />
										Copy Share Link
									</Button>
								)}
							</DialogFooter>
						</>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}

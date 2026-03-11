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
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { calculateGST, formatCurrency } from "@/lib/gst";
import { usePdfDownload } from "@/hooks/usePdfDownload";
import { INVOICE_TITLE, DATE_LABEL, DUE_DATE_LABEL } from "@/lib/invoices/invoice-template";
import { InvoiceTotals } from "@/components/invoices/InvoiceTotals";
import { generateExternalInvoicePdf, downloadBytesAsPdf } from "@/lib/invoices/generate-external-invoice-pdf";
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
	const [pdfGenerating, setPdfGenerating] = useState(false);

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
				<DialogContent className="flex max-h-[90vh] max-w-2xl flex-col overflow-hidden">
					<DialogHeader className="shrink-0">
						<DialogTitle>Invoice Preview</DialogTitle>
					</DialogHeader>
					{previewInvoice && (
						<>
							<div className="min-h-0 flex-1 overflow-y-auto" aria-label="Invoice preview content">
								<div id="ext-invoice-pdf" className="min-w-0 p-8 rounded-lg">
									{/* Letterhead - match client shared invoice */}
									{(profile?.company_name || (profile as { abn?: string })?.abn || (profile as { company_address?: string })?.company_address) && (
										<div className="mb-4 border-b pb-4">
											{profile?.company_name && (
												<h1 className="text-xl font-bold tracking-tight">{profile.company_name}</h1>
											)}
											{(profile as { abn?: string })?.abn && (
												<p className="text-xs text-muted-foreground mt-1">ABN: {(profile as { abn?: string }).abn}</p>
											)}
											{(profile as { company_address?: string })?.company_address && (
												<p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap wrap-break-word">
													{(profile as { company_address?: string }).company_address}
												</p>
											)}
											<div className="mt-2 h-0.5 w-full bg-primary/20 rounded" aria-hidden />
										</div>
									)}

									{/* Header - match client CardHeader */}
									<div className="flex justify-between items-start border-b pb-4 gap-4">
										<div className="min-w-0">
											<h2 className="text-xl font-bold">{INVOICE_TITLE.toUpperCase()}</h2>
											<p className="text-sm text-muted-foreground mt-1">{previewInvoice.invoice_number}</p>
											<p className="mt-1 text-sm text-muted-foreground wrap-break-word">
												{clientCompany ? `${clientName} – ${clientCompany}` : clientName}
											</p>
										</div>
										<div className="text-right shrink-0">
											<p className="text-xs text-muted-foreground">{DATE_LABEL}</p>
											<p className="text-sm font-medium">{format(new Date(previewInvoice.invoice_date), "dd MMMM yyyy")}</p>
											{previewInvoice.due_date && (
												<>
													<p className="text-xs text-muted-foreground mt-2">{DUE_DATE_LABEL}</p>
													<p className="text-sm font-medium">{format(new Date(previewInvoice.due_date), "dd MMMM yyyy")}</p>
												</>
											)}
										</div>
									</div>

									{/* Table - match client: border rounded-lg overflow-hidden, Tailwind only */}
									<div className="border rounded-lg overflow-hidden mt-4">
										<Table>
											<TableHeader>
												<TableRow>
													<TableHead className="w-[50%] text-sm">Description</TableHead>
													<TableHead className="text-right text-sm">Quantity</TableHead>
													<TableHead className="text-right text-sm">Amount</TableHead>
													<TableHead className="text-right text-sm">Total</TableHead>
												</TableRow>
											</TableHeader>
											<TableBody>
												{(Array.isArray(previewInvoice.line_items) ? previewInvoice.line_items : []).map(
													(
														item: {
															description?: string;
															amount?: number;
															quantity?: number;
															total?: number;
														},
														i: number
													) => {
														const qty = item.quantity ?? 1;
														const amt = item.amount ?? 0;
														const total = item.total ?? amt * qty;
														return (
															<TableRow key={i}>
																<TableCell className="font-medium text-sm wrap-break-word max-w-0">
																	{item.description ?? "-"}
																</TableCell>
																<TableCell className="text-right text-sm shrink-0">{qty}</TableCell>
																<TableCell className="text-right text-sm shrink-0">{formatCurrency(amt)}</TableCell>
																<TableCell className="text-right font-medium text-sm shrink-0">{formatCurrency(total)}</TableCell>
															</TableRow>
														);
													}
												)}
											</TableBody>
										</Table>
									</div>

									<div className="mt-4">
										<InvoiceTotals
											subtotal={Number(previewInvoice.amount)}
											gstAmount={Number(previewInvoice.gst_amount)}
											total={Number(previewInvoice.total_inc_gst)}
											gstIncluded={(previewInvoice.gst_amount ?? 0) > 0}
											showMargin={false}
											alwaysShowGst
										/>
									</div>
								</div>
							</div>

							<DialogFooter className="shrink-0 print:hidden border-t pt-4">
								<Button
									variant="outline"
									onClick={async () => {
										if (!previewInvoice) return;
										setPdfGenerating(true);
										try {
											const items = Array.isArray(previewInvoice.line_items)
												? (previewInvoice.line_items as { description?: string; amount?: number; quantity?: number; total?: number }[])
												: [];
											const bytes = await generateExternalInvoicePdf({
												invoiceNumber: previewInvoice.invoice_number,
												invoiceDate: previewInvoice.invoice_date,
												dueDate: previewInvoice.due_date ?? undefined,
												subtitle: clientCompany ? `${clientName} – ${clientCompany}` : clientName,
												lineItems: items,
												subtotal: Number(previewInvoice.amount),
												gstAmount: Number(previewInvoice.gst_amount ?? 0),
												totalIncGst: Number(previewInvoice.total_inc_gst),
												gstIncluded: (previewInvoice.gst_amount ?? 0) > 0,
												issuerCompanyName: profile?.company_name ?? undefined,
												issuerAbn: (profile as { abn?: string } | null)?.abn ?? undefined,
												issuerAddress: (profile as { company_address?: string } | null)?.company_address ?? undefined,
											});
											downloadBytesAsPdf(bytes, `${previewInvoice.invoice_number}.pdf`);
										} catch (e) {
											console.error("PDF generation error:", e);
											toast.error(e instanceof Error ? e.message : "Failed to generate PDF");
										} finally {
											setPdfGenerating(false);
										}
									}}
									disabled={pdfGenerating}
									className="gap-2"
								>
									<Download className="h-4 w-4" />
									{pdfGenerating ? "Generating…" : "Download PDF"}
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

"use client";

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
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import {
	useCreateExternalInvoice,
	useDeleteExternalInvoice,
	useExternalJob,
	useUpdateExternalInvoiceById,
} from "@/hooks/useExternalJobs";
import { usePdfDownload } from "@/hooks/usePdfDownload";
import { calculateGST, formatCurrency } from "@/lib/gst";
import type { ExternalInvoice } from "@/lib/types";

interface LineItem {
	id: string;
	description: string;
	amount: number;
}

interface ExternalInvoicesTabProps {
	externalJobId: string;
	clientName: string;
	clientCompany: string | null;
	clientEmail: string | null;
	clientAddress: string | null;
	isGstRegistered?: boolean;
}

export default function ExternalInvoicesTab({
	externalJobId,
	clientName,
	clientCompany,
	clientEmail,
	clientAddress,
	isGstRegistered = false,
}: ExternalInvoicesTabProps) {
	const { profile } = useAuth();
	const { toast } = useToast();
	const { downloadPdf, generating } = usePdfDownload();
	const { data, isLoading } = useExternalJob(externalJobId);

	const invoices: ExternalInvoice[] = data?.invoices ?? [];
	const timeLogs = data?.time_logs ?? [];

	const createInvoice = useCreateExternalInvoice(externalJobId, {
		onSuccess: () => {
			toast({ title: "Invoice created!" });
			setShowCreate(false);
			setInvoiceNumber("");
			setInvoiceDescription("");
			setLineItems([]);
		},
		onError: (err) =>
			toast({
				title: "Error",
				description: err.message,
				variant: "destructive",
			}),
	});
	const updateInvoiceStatusMutation = useUpdateExternalInvoiceById(
		externalJobId,
		{
			onSuccess: (_, variables) => {
				if (variables?.status)
					toast({ title: `Invoice marked as ${variables.status}` });
			},
			onError: (err) =>
				toast({
					title: "Error",
					description: err.message,
					variant: "destructive",
				}),
		},
	);
	const deleteInvoiceMutation = useDeleteExternalInvoice(externalJobId, {
		onSuccess: () => toast({ title: "Invoice deleted" }),
		onError: (err) =>
			toast({
				title: "Error",
				description: err.message,
				variant: "destructive",
			}),
	});

	const [showCreate, setShowCreate] = useState(false);
	const [previewInvoice, setPreviewInvoice] = useState<ExternalInvoice | null>(
		null,
	);

	const [invoiceNumber, setInvoiceNumber] = useState("");
	const [invoiceDescription, setInvoiceDescription] = useState("");
	const [invoiceDate, setInvoiceDate] = useState(
		format(new Date(), "yyyy-MM-dd"),
	);
	const [dueDate, setDueDate] = useState("");
	const [lineItems, setLineItems] = useState<LineItem[]>([]);

	const generateFromTimesheets = () => {
		const nextNum = `INV-${String(invoices.length + 1).padStart(3, "0")}`;
		setInvoiceNumber(nextNum);
		setInvoiceDate(format(new Date(), "yyyy-MM-dd"));

		// Create line items from time logs
		const items: LineItem[] = timeLogs.map((log) => ({
			id: log.id,
			description: `${format(new Date(log.work_date), "dd MMM yyyy")} — ${log.description || `${log.hours_worked}hrs worked`}`,
			amount: log.total_amount || 0,
		}));
		setLineItems(
			items.length > 0
				? items
				: [{ id: Date.now().toString(), description: "", amount: 0 }],
		);
		setShowCreate(true);
	};

	const createBlankInvoice = () => {
		const nextNum = `INV-${String(invoices.length + 1).padStart(3, "0")}`;
		setInvoiceNumber(nextNum);
		setInvoiceDate(format(new Date(), "yyyy-MM-dd"));
		setLineItems([{ id: Date.now().toString(), description: "", amount: 0 }]);
		setShowCreate(true);
	};

	const addLineItem = () =>
		setLineItems([
			...lineItems,
			{ id: Date.now().toString(), description: "", amount: 0 },
		]);
	const removeLineItem = (id: string) => {
		if (lineItems.length > 1)
			setLineItems(lineItems.filter((l) => l.id !== id));
	};
	const updateLineItem = (
		id: string,
		field: "description" | "amount",
		value: string,
	) => {
		setLineItems(
			lineItems.map((l) =>
				l.id === id
					? {
							...l,
							[field]:
								field === "amount" ? Number.parseFloat(value) || 0 : value,
						}
					: l,
			),
		);
	};

	const subtotal = lineItems.reduce((s, l) => s + l.amount, 0);
	const gstBreakdown = useMemo(
		() => calculateGST(subtotal, false, isGstRegistered),
		[subtotal, isGstRegistered],
	);

	const handleSaveInvoice = () => {
		if (!invoiceNumber.trim() || subtotal <= 0) return;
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
	};

	const updateInvoiceStatus = (invoiceId: string, status: string) => {
		updateInvoiceStatusMutation.mutate({ invoiceId, status });
	};

	const deleteInvoice = (invoiceId: string) => {
		deleteInvoiceMutation.mutate(invoiceId);
	};

	const copyShareLink = (token: string) => {
		const url = `${typeof window !== "undefined" ? window.location.origin : ""}/invoice/external/${token}`;
		navigator.clipboard.writeText(url);
		toast({ title: "Link copied to clipboard!" });
	};

	const getStatusBadge = (status: string) => {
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
	};

	if (isLoading) {
		return (
			<div className="space-y-4">
				<div className="h-10 w-full animate-pulse rounded bg-muted" />
				<div className="h-48 animate-pulse rounded bg-muted" />
			</div>
		);
	}

	return (
		<div className="space-y-4">
			{/* Action buttons */}
			<div className="flex flex-wrap gap-3">
				<Button
					onClick={generateFromTimesheets}
					disabled={timeLogs.length === 0}
					className="gap-2"
				>
					<Receipt className="h-4 w-4" />
					Generate from Timesheets
				</Button>
				<Button
					variant="outline"
					onClick={createBlankInvoice}
					className="gap-2"
				>
					<Plus className="h-4 w-4" />
					Blank Invoice
				</Button>
			</div>

			{/* Invoices list */}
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
						<p className="py-4 text-center text-muted-foreground">
							No invoices yet. Generate one from your timesheets or create a
							blank invoice.
						</p>
					) : (
						<div className="space-y-3">
							{invoices.map((inv) => {
								const items = Array.isArray(inv.line_items)
									? inv.line_items
									: [];
								return (
									<div key={inv.id} className="rounded-lg border p-4">
										<div className="flex items-start justify-between gap-3">
											<div>
												<div className="mb-1 flex items-center gap-2">
													<span className="font-semibold">
														{inv.invoice_number}
													</span>
													{getStatusBadge(inv.status)}
												</div>
												<p className="text-muted-foreground text-sm">
													{format(new Date(inv.invoice_date), "dd MMM yyyy")}
													{inv.due_date &&
														` • Due: ${format(new Date(inv.due_date), "dd MMM yyyy")}`}
												</p>
												{inv.description && (
													<p className="mt-1 text-sm">{inv.description}</p>
												)}
											</div>
											<div className="text-right">
												<p className="font-bold text-lg">
													{formatCurrency(inv.total_inc_gst)}
												</p>
												{inv.gst_amount > 0 && (
													<p className="text-muted-foreground text-xs">
														incl. {formatCurrency(inv.gst_amount)} GST
													</p>
												)}
											</div>
										</div>

										<div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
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
													onClick={() => updateInvoiceStatus(inv.id, "sent")}
													className="gap-1"
												>
													<Send className="h-3 w-3" /> Mark Sent
												</Button>
											)}
											{inv.status === "sent" && (
												<Button
													variant="outline"
													size="sm"
													onClick={() => updateInvoiceStatus(inv.id, "paid")}
													className="gap-1"
												>
													<CheckCircle2 className="h-3 w-3" /> Mark Paid
												</Button>
											)}
											{inv.status === "draft" && (
												<Button
													variant="ghost"
													size="sm"
													onClick={() => deleteInvoice(inv.id)}
													disabled={deleteInvoiceMutation.isPending}
													className="ml-auto gap-1 text-muted-foreground hover:text-destructive"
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
				<DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Create Invoice</DialogTitle>
						<DialogDescription>
							For: {clientName}
							{clientCompany ? ` — ${clientCompany}` : ""}
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-4">
						<div className="grid grid-cols-2 gap-3">
							<div>
								<Label>Invoice Number *</Label>
								<Input
									value={invoiceNumber}
									onChange={(e) => setInvoiceNumber(e.target.value)}
									placeholder="INV-001"
								/>
							</div>
							<div>
								<Label>Invoice Date</Label>
								<Input
									type="date"
									value={invoiceDate}
									onChange={(e) => setInvoiceDate(e.target.value)}
								/>
							</div>
						</div>
						<div className="grid grid-cols-2 gap-3">
							<div>
								<Label>Due Date</Label>
								<Input
									type="date"
									value={dueDate}
									onChange={(e) => setDueDate(e.target.value)}
								/>
							</div>
							<div>
								<Label>Description</Label>
								<Input
									value={invoiceDescription}
									onChange={(e) => setInvoiceDescription(e.target.value)}
									placeholder="Optional"
								/>
							</div>
						</div>

						{/* Line items */}
						<div>
							<div className="mb-2 flex items-center justify-between">
								<Label>Line Items</Label>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={addLineItem}
									className="text-xs"
								>
									<Plus className="mr-1 h-3 w-3" /> Add
								</Button>
							</div>
							<div className="space-y-2">
								{lineItems.map((item, i) => (
									<div key={item.id} className="flex items-start gap-2">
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
											min="0"
											step="0.01"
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

						{/* Totals */}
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
							<div className="flex justify-between border-t pt-1 font-bold text-base">
								<span>Total{isGstRegistered ? " (inc GST)" : ""}:</span>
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
							{createInvoice.isPending ? "Saving..." : "Create Invoice"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Invoice Preview Dialog */}
			<Dialog
				open={!!previewInvoice}
				onOpenChange={() => setPreviewInvoice(null)}
			>
				<DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Invoice Preview</DialogTitle>
					</DialogHeader>
					{previewInvoice && (
						<>
							<div
								id="ext-invoice-pdf"
								className="space-y-6 rounded-lg bg-white p-8 text-black"
							>
								{/* Header */}
								<div className="flex items-start justify-between">
									<div>
										<h2 className="font-bold text-2xl text-gray-900">
											INVOICE
										</h2>
										<p className="mt-1 text-gray-600">
											{previewInvoice.invoice_number}
										</p>
									</div>
									<div className="text-right text-gray-600 text-sm">
										<p className="font-semibold text-gray-900">
											{profile?.company_name || profile?.full_name}
										</p>
										{profile?.email && <p>{profile.email}</p>}
									</div>
								</div>

								<Separator className="bg-gray-200" />

								{/* Client & Dates */}
								<div className="grid grid-cols-2 gap-6 text-sm">
									<div>
										<p className="mb-1 font-medium text-gray-500">BILL TO</p>
										<p className="font-semibold text-gray-900">{clientName}</p>
										{clientCompany && (
											<p className="text-gray-600">{clientCompany}</p>
										)}
										{clientEmail && (
											<p className="text-gray-600">{clientEmail}</p>
										)}
										{clientAddress && (
											<p className="text-gray-600">{clientAddress}</p>
										)}
									</div>
									<div className="text-right">
										<p className="mb-1 font-medium text-gray-500">DETAILS</p>
										<p className="text-gray-600">
											Date:{" "}
											{format(
												new Date(previewInvoice.invoice_date),
												"dd MMM yyyy",
											)}
										</p>
										{previewInvoice.due_date && (
											<p className="text-gray-600">
												Due:{" "}
												{format(
													new Date(previewInvoice.due_date),
													"dd MMM yyyy",
												)}
											</p>
										)}
									</div>
								</div>

								{/* Line items table */}
								<div className="overflow-hidden rounded-lg border border-gray-200">
									<table className="w-full text-sm">
										<thead className="bg-gray-50">
											<tr>
												<th className="p-3 text-left font-medium text-gray-600">
													Description
												</th>
												<th className="p-3 text-right font-medium text-gray-600">
													Amount
												</th>
											</tr>
										</thead>
										<tbody>
											{(Array.isArray(previewInvoice.line_items)
												? previewInvoice.line_items
												: []
											).map((item: any, i: number) => (
												<tr key={i} className="border-gray-100 border-t">
													<td className="p-3 text-gray-900">
														{item.description || "-"}
													</td>
													<td className="p-3 text-right text-gray-900">
														{formatCurrency(item.amount || 0)}
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>

								{/* Totals */}
								<div className="flex justify-end">
									<div className="w-64 space-y-1 text-sm">
										<div className="flex justify-between">
											<span className="text-gray-600">Subtotal:</span>
											<span className="text-gray-900">
												{formatCurrency(previewInvoice.amount)}
											</span>
										</div>
										{previewInvoice.gst_amount > 0 && (
											<div className="flex justify-between">
												<span className="text-gray-600">GST (10%):</span>
												<span className="text-gray-900">
													{formatCurrency(previewInvoice.gst_amount)}
												</span>
											</div>
										)}
										<div className="flex justify-between border-gray-200 border-t pt-2 font-bold text-base">
											<span className="text-gray-900">Total:</span>
											<span className="text-gray-900">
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
									{generating ? "Generating..." : "Download PDF"}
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

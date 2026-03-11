"use client";

import { format } from "date-fns";
import { Download, FileText, Loader2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { InvoiceTotals } from "@/components/invoices/InvoiceTotals";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	downloadBytesAsPdf,
	generateExternalInvoicePdf,
} from "@/lib/invoices/generate-external-invoice-pdf";
import {
	DATE_LABEL,
	DUE_DATE_LABEL,
	INVOICE_TITLE,
} from "@/lib/invoices/invoice-template";

interface LineItem {
	description?: string | null;
	amount?: number;
	quantity?: number;
	total?: number;
}

interface ExternalInvoiceData {
	id: string;
	invoice_number: string;
	description: string | null;
	amount: number;
	gst_amount: number;
	total_inc_gst: number;
	invoice_date: string;
	due_date: string | null;
	status: string;
	line_items: LineItem[];
	pdf_url: string | null;
	created_at: string;
}

interface ExternalJobData {
	id: string;
	title: string;
	client_name: string | null;
	client_company: string | null;
}

interface InvoiceIssuer {
	company_name: string | null;
	abn: string | null;
	address: string | null;
}

export default function SharedExternalInvoicePage() {
	const params = useParams();
	const token =
		typeof params.token === "string" ? params.token : (params.token?.[0] ?? "");
	const [invoice, setInvoice] = useState<ExternalInvoiceData | null>(null);
	const [job, setJob] = useState<ExternalJobData | null>(null);
	const [issuer, setIssuer] = useState<InvoiceIssuer | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [pdfGenerating, setPdfGenerating] = useState(false);

	useEffect(() => {
		if (!token) {
			setError("Invalid link");
			setLoading(false);
			return;
		}
		fetch(`/api/invoices/external/${token}`)
			.then((res) => {
				if (!res.ok) {
					if (res.status === 404) {
						setError("Invoice not found or link has expired");
						return null;
					}
					throw new Error("Failed to load invoice");
				}
				return res.json();
			})
			.then((data) => {
				if (data) {
					setInvoice(data.invoice);
					setJob(data.job ?? null);
					setIssuer(data.issuer ?? null);
				}
			})
			.catch(() => setError("Failed to load invoice"))
			.finally(() => setLoading(false));
	}, [token]);

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		);
	}

	if (error || !invoice) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<Card className="mx-auto max-w-md">
					<CardContent className="py-12 text-center">
						<FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h2 className="mb-2 font-semibold text-xl">Invoice not found</h2>
						<p className="text-muted-foreground">
							{error ?? "This invoice link is invalid or has expired."}
						</p>
					</CardContent>
				</Card>
			</div>
		);
	}

	const lineItems = Array.isArray(invoice.line_items) ? invoice.line_items : [];

	return (
		<div className="min-h-screen bg-muted/30 px-4 py-8 pt-28 print:bg-white print:py-0">
			<div className="mx-auto max-w-4xl">
				<div className="mb-6 flex justify-end gap-3 print:hidden">
					<Button
						variant="outline"
						disabled={pdfGenerating}
						onClick={async () => {
							if (!invoice) return;
							setPdfGenerating(true);
							try {
								const subtitle =
									invoice.description ??
									(job
										? `${job.title}${job.client_company || job.client_name ? ` – ${[job.client_company, job.client_name].filter(Boolean).join(", ")}` : ""}`
										: undefined);
								const bytes = await generateExternalInvoicePdf({
									invoiceNumber: invoice.invoice_number,
									invoiceDate: invoice.invoice_date,
									dueDate: invoice.due_date ?? undefined,
									subtitle: subtitle ?? undefined,
									lineItems: Array.isArray(invoice.line_items)
										? invoice.line_items
										: [],
									subtotal: Number(invoice.amount),
									gstAmount: Number(invoice.gst_amount),
									totalIncGst: Number(invoice.total_inc_gst),
									gstIncluded: invoice.gst_amount > 0,
									issuerCompanyName: issuer?.company_name ?? undefined,
									issuerAbn: issuer?.abn ?? undefined,
									issuerAddress: issuer?.address ?? undefined,
								});
								downloadBytesAsPdf(bytes, `${invoice.invoice_number}.pdf`);
							} catch {
								// silent – user sees no toast on shared page
							} finally {
								setPdfGenerating(false);
							}
						}}
					>
						{pdfGenerating ? (
							<Loader2 className="mr-2 h-4 w-4 animate-spin" />
						) : (
							<Download className="mr-2 h-4 w-4" />
						)}
						Download PDF
					</Button>
				</div>

				<Card className="bg-transparent print:border-none print:shadow-none">
					{/* Letterhead - match client shared invoice */}
					{(issuer?.company_name || issuer?.abn || issuer?.address) && (
						<div className="border-b px-6 py-4 print:py-3">
							<div>
								{issuer.company_name && (
									<h1 className="font-bold text-xl tracking-tight">
										{issuer.company_name}
									</h1>
								)}
								{issuer.abn && (
									<p className="mt-1 text-muted-foreground text-xs">
										ABN: {issuer.abn}
									</p>
								)}
								{issuer.address && (
									<p className="mt-1 whitespace-pre-wrap text-muted-foreground text-xs">
										{issuer.address}
									</p>
								)}
							</div>
							<div
								className="mt-2 h-0.5 w-full rounded bg-primary/20"
								aria-hidden
							/>
						</div>
					)}

					<CardHeader className="border-b py-4">
						<div className="flex items-start justify-between">
							<div>
								<CardTitle className="font-bold text-xl">
									{INVOICE_TITLE.toUpperCase()}
								</CardTitle>
								<p className="mt-1 text-muted-foreground text-sm">
									{invoice.invoice_number}
								</p>
								{(job || invoice.description) && (
									<p className="mt-1 text-muted-foreground text-sm">
										{invoice.description ||
											(job
												? `${job.title}${job.client_company || job.client_name ? ` – ${[job.client_company, job.client_name].filter(Boolean).join(", ")}` : ""}`
												: "")}
									</p>
								)}
							</div>
							<div className="text-right">
								<p className="text-muted-foreground text-xs">{DATE_LABEL}</p>
								<p className="font-medium text-sm">
									{format(new Date(invoice.invoice_date), "dd MMMM yyyy")}
								</p>
								{invoice.due_date && (
									<>
										<p className="mt-2 text-muted-foreground text-xs">
											{DUE_DATE_LABEL}
										</p>
										<p className="font-medium text-sm">
											{format(new Date(invoice.due_date), "dd MMMM yyyy")}
										</p>
									</>
								)}
							</div>
						</div>
					</CardHeader>

					<CardContent className="space-y-4 py-4">
						{lineItems.length > 0 && (
							<div className="overflow-hidden rounded-lg border">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead className="w-[50%] text-sm">
												Description
											</TableHead>
											<TableHead className="text-right text-sm">
												Quantity
											</TableHead>
											<TableHead className="text-right text-sm">
												Amount
											</TableHead>
											<TableHead className="text-right text-sm">
												Total
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{lineItems.map((item, idx) => {
											const qty = item.quantity ?? 1;
											const amt = item.amount ?? 0;
											const total =
												item.total ??
												(typeof item.amount === "number"
													? item.amount * qty
													: 0);
											return (
												<TableRow key={idx}>
													<TableCell className="font-medium text-sm">
														{item.description ?? "—"}
													</TableCell>
													<TableCell className="text-right text-sm">
														{qty}
													</TableCell>
													<TableCell className="text-right text-sm">
														$
														{Number(amt).toLocaleString("en-AU", {
															minimumFractionDigits: 2,
														})}
													</TableCell>
													<TableCell className="text-right font-medium text-sm">
														$
														{Number(total).toLocaleString("en-AU", {
															minimumFractionDigits: 2,
														})}
													</TableCell>
												</TableRow>
											);
										})}
									</TableBody>
								</Table>
							</div>
						)}

						<InvoiceTotals
							subtotal={Number(invoice.amount)}
							gstAmount={Number(invoice.gst_amount)}
							total={Number(invoice.total_inc_gst)}
							gstIncluded={invoice.gst_amount > 0}
							showMargin={false}
						/>
					</CardContent>
				</Card>

				<div className="mt-6 text-center text-muted-foreground text-sm print:hidden">
					<p>Powered by BuildMatch</p>
				</div>
			</div>
		</div>
	);
}

"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { Download, FileText, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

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

export default function SharedExternalInvoicePage() {
	const params = useParams();
	const token =
		typeof params.token === "string" ? params.token : params.token?.[0] ?? "";
	const [invoice, setInvoice] = useState<ExternalInvoiceData | null>(null);
	const [job, setJob] = useState<ExternalJobData | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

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
				}
			})
			.catch(() => setError("Failed to load invoice"))
			.finally(() => setLoading(false));
	}, [token]);

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
			</div>
		);
	}

	if (error || !invoice) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<Card className="mx-auto max-w-md">
					<CardContent className="py-12 text-center">
						<FileText className="text-muted-foreground mx-auto mb-4 h-12 w-12" />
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
					{invoice.pdf_url && (
						<Button
							variant="outline"
							onClick={() => window.open(invoice.pdf_url!, "_blank")}
						>
							<Download className="mr-2 h-4 w-4" />
							Download PDF
						</Button>
					)}
				</div>

				<Card className="print:border-none print:shadow-none">
					<CardHeader className="border-b">
						<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
							<div>
								<CardTitle className="text-2xl font-bold">INVOICE</CardTitle>
								<p className="text-muted-foreground mt-1 text-lg">
									{invoice.invoice_number}
								</p>
								{job && (
									<p className="text-muted-foreground mt-1 text-sm">
										{job.title}
										{(job.client_company || job.client_name) &&
											` · ${[job.client_company, job.client_name].filter(Boolean).join(", ")}`}
									</p>
								)}
							</div>
							<div className="text-left sm:text-right">
								<p className="text-muted-foreground text-sm">Date</p>
								<p className="font-medium">
									{format(new Date(invoice.invoice_date), "dd MMMM yyyy")}
								</p>
								{invoice.due_date && (
									<>
										<p className="text-muted-foreground mt-2 text-sm">
											Due date
										</p>
										<p className="font-medium">
											{format(new Date(invoice.due_date), "dd MMMM yyyy")}
										</p>
									</>
								)}
							</div>
						</div>
					</CardHeader>

					<CardContent className="space-y-6 py-6">
						{invoice.description && (
							<div>
								<p className="text-muted-foreground text-sm">Description</p>
								<p className="font-medium">{invoice.description}</p>
							</div>
						)}

						{lineItems.length > 0 && (
							<div className="overflow-hidden rounded-lg border">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead className="w-[50%]">Description</TableHead>
											<TableHead className="text-right">Quantity</TableHead>
											<TableHead className="text-right">Amount</TableHead>
											<TableHead className="text-right">Total</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{lineItems.map((item, idx) => {
											const qty = item.quantity ?? 1;
											const amt = item.amount ?? 0;
											const total =
												item.total ?? (typeof item.amount === "number" ? item.amount * qty : 0);
											return (
												<TableRow key={idx}>
													<TableCell className="font-medium">
														{item.description ?? "—"}
													</TableCell>
													<TableCell className="text-right">
														{qty}
													</TableCell>
													<TableCell className="text-right">
														$
														{Number(amt).toLocaleString("en-AU", {
															minimumFractionDigits: 2,
														})}
													</TableCell>
													<TableCell className="text-right font-medium">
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

						<div className="flex justify-end">
							<div className="w-full max-w-xs space-y-2">
								<div className="flex justify-between py-2">
									<span className="text-muted-foreground">Subtotal</span>
									<span>
										$
										{Number(invoice.amount).toLocaleString("en-AU", {
											minimumFractionDigits: 2,
										})}
									</span>
								</div>
								{invoice.gst_amount > 0 && (
									<div className="flex justify-between py-2">
										<span className="text-muted-foreground">GST (10%)</span>
										<span>
											$
											{Number(invoice.gst_amount).toLocaleString("en-AU", {
												minimumFractionDigits: 2,
											})}
										</span>
									</div>
								)}
								<div className="flex justify-between border-t-2 border-foreground py-3 font-bold text-lg">
									<span>Total (inc. GST)</span>
									<span>
										$
										{Number(invoice.total_inc_gst).toLocaleString("en-AU", {
											minimumFractionDigits: 2,
										})}
									</span>
								</div>
							</div>
						</div>
					</CardContent>
				</Card>

				<div className="mt-6 text-center text-muted-foreground text-sm print:hidden">
					<p>Powered by BuildMatch</p>
				</div>
			</div>
		</div>
	);
}

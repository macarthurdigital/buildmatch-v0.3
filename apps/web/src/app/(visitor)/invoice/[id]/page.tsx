"use client";

import { format } from "date-fns";
import { CreditCard, Download, FileText, Loader2 } from "lucide-react";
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
import { usePdfDownload } from "@/hooks/usePdfDownload";
import { supabase } from "@/integrations/supabase/client";
import {
	BILL_TO_LABEL,
	DATE_LABEL,
	DUE_DATE_LABEL,
	INVOICE_TITLE,
	NOTES_LABEL,
	PAYMENT_DETAILS_LABEL,
} from "@/lib/invoices/invoice-template";

interface InvoiceItem {
	id: string;
	description: string | null;
	amount: number;
	margin_percent: number;
	margin_amount: number;
	total: number;
}

interface Invoice {
	id: string;
	invoice_number: string;
	invoice_date: string;
	due_date: string | null;
	client_name: string | null;
	subtotal: number;
	margin_amount: number;
	total: number;
	notes: string | null;
	bundled_pdf_url: string | null;
	bundled_pdf_name: string | null;
	gst_included: boolean;
	gst_amount: number;
	payment_bsb?: string | null;
	payment_account_number?: string | null;
	payment_account_name?: string | null;
	payment_instructions?: string | null;
	builder_abn?: string | null;
	builder_company_address?: string | null;
	company_logo_url?: string | null;
	created_by?: string | null;
}

interface BuilderInfo {
	company_name: string | null;
	company_logo_url: string | null;
}

export default function SharedInvoice() {
	const params = useParams();
	const token =
		typeof params.id === "string" ? params.id : (params.id?.[0] ?? "");
	const [invoice, setInvoice] = useState<Invoice | null>(null);
	const [items, setItems] = useState<InvoiceItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [builderInfo, setBuilderInfo] = useState<BuilderInfo | null>(null);

	useEffect(() => {
		if (token) {
			fetchInvoice();
		}
	}, [token]);

	const fetchInvoice = async () => {
		try {
			const { data: invoiceData, error: invoiceError } = await (
				supabase as any
			).rpc("get_shared_invoice", { p_share_token: token });

			if (invoiceError) throw invoiceError;

			const list = Array.isArray(invoiceData) ? invoiceData : [];
			if (list.length === 0) {
				setError("Invoice not found or link has expired");
				setLoading(false);
				return;
			}

			const inv = list[0] as Invoice;
			setInvoice(inv);

			// Fetch builder info for logo/company name
			if (inv.created_by) {
				const { data: profileData } = await supabase
					.from("profiles")
					.select("company_name, company_logo_url")
					.eq("id", inv.created_by)
					.single();

				if (profileData && !("error" in profileData)) {
					setBuilderInfo(profileData as unknown as BuilderInfo);
				}
			}

			const { data: itemsData, error: itemsError } = await (
				supabase as any
			).rpc("get_shared_invoice_items", { p_share_token: token });

			if (itemsError) throw itemsError;
			setItems(Array.isArray(itemsData) ? (itemsData as InvoiceItem[]) : []);
		} catch (err) {
			console.error("Error fetching shared invoice:", err);
			setError("Failed to load invoice");
		} finally {
			setLoading(false);
		}
	};

	const { downloadPdf, generating: pdfGenerating } = usePdfDownload();

	const handleDownload = () => {
		if (!invoice) return;
		const filename = `${invoice.invoice_number}.pdf`;
		downloadPdf("invoice-content", { filename });
	};

	const logoUrl = invoice?.company_logo_url || builderInfo?.company_logo_url;
	const companyName = builderInfo?.company_name;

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
						<h2 className="mb-2 font-semibold text-xl">Invoice Not Found</h2>
						<p className="text-muted-foreground">
							{error || "This invoice link is invalid or has expired."}
						</p>
					</CardContent>
				</Card>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-muted/30 px-4 py-8 print:bg-white print:py-0">
			<div className="mx-auto max-w-4xl">
				{/* Action Buttons */}
				<div className="mb-6 flex justify-end gap-3 print:hidden">
					{invoice.bundled_pdf_url && (
						<Button
							variant="outline"
							onClick={() => window.open(invoice.bundled_pdf_url!, "_blank")}
						>
							<FileText className="mr-2 h-4 w-4" />
							View Supporting Documents
						</Button>
					)}
					<Button onClick={handleDownload} disabled={pdfGenerating}>
						{pdfGenerating ? (
							<>
								<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								Generating...
							</>
						) : (
							<>
								<Download className="mr-2 h-4 w-4" />
								Download PDF
							</>
						)}
					</Button>
				</div>

				<div id="invoice-content">
					<Card className="print:border-none print:shadow-none">
						{/* Letterhead - Builder's branding */}
						{(logoUrl ||
							companyName ||
							invoice.builder_abn ||
							invoice.builder_company_address) && (
							<div className="border-b bg-muted/50 px-6 py-6 print:py-4">
								<div className="flex items-center gap-4">
									{logoUrl && (
										<img
											src={logoUrl}
											alt="Company logo"
											className="h-20 w-20 rounded-lg object-contain"
										/>
									)}
									<div>
										{companyName && (
											<h1 className="font-bold text-2xl tracking-tight">
												{companyName}
											</h1>
										)}
										{invoice.builder_abn && (
											<p className="text-muted-foreground text-sm">
												ABN: {invoice.builder_abn}
											</p>
										)}
										{invoice.builder_company_address && (
											<p className="mt-1 whitespace-pre-wrap text-muted-foreground text-sm">
												{invoice.builder_company_address}
											</p>
										)}
									</div>
								</div>
								<div
									className="mt-2 h-0.5 w-full rounded bg-primary/20"
									aria-hidden
								/>
							</div>
						)}

						<CardHeader className="border-b">
							<div className="flex items-start justify-between">
								<div>
									<CardTitle className="font-bold text-3xl">
										{INVOICE_TITLE.toUpperCase()}
									</CardTitle>
									<p className="mt-1 text-lg text-muted-foreground">
										{invoice.invoice_number}
									</p>
								</div>
								<div className="text-right">
									<p className="text-muted-foreground text-sm">{DATE_LABEL}</p>
									<p className="font-medium">
										{format(new Date(invoice.invoice_date), "dd MMMM yyyy")}
									</p>
									{invoice.due_date && (
										<>
											<p className="mt-2 text-muted-foreground text-sm">
												{DUE_DATE_LABEL}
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
							{invoice.client_name && (
								<div>
									<p className="text-muted-foreground text-sm">
										{BILL_TO_LABEL}
									</p>
									<p className="font-medium text-lg">{invoice.client_name}</p>
								</div>
							)}

							{/* Line Items */}
							<div className="overflow-hidden rounded-lg border">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead className="w-[50%]">Description</TableHead>
											<TableHead className="text-right">Amount</TableHead>
											<TableHead className="text-right">Margin</TableHead>
											<TableHead className="text-right">Total</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{items.map((item) => (
											<TableRow key={item.id}>
												<TableCell className="font-medium">
													{item.description || "-"}
												</TableCell>
												<TableCell className="text-right">
													$
													{Number(item.amount).toLocaleString("en-AU", {
														minimumFractionDigits: 2,
													})}
												</TableCell>
												<TableCell className="text-right text-muted-foreground">
													{item.margin_percent}%
												</TableCell>
												<TableCell className="text-right font-medium">
													$
													{Number(item.total).toLocaleString("en-AU", {
														minimumFractionDigits: 2,
													})}
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>

							{/* Totals */}
							<InvoiceTotals
								subtotal={Number(invoice.subtotal)}
								marginAmount={Number(invoice.margin_amount)}
								gstAmount={Number(invoice.gst_amount)}
								total={Number(invoice.total)}
								gstIncluded={invoice.gst_included}
								showMargin={true}
							/>

							{invoice.notes && (
								<div className="border-t pt-4">
									<p className="mb-2 text-muted-foreground text-sm">
										{NOTES_LABEL}
									</p>
									<p className="whitespace-pre-wrap text-sm">{invoice.notes}</p>
								</div>
							)}

							{/* Payment Details */}
							{(invoice.payment_bsb ||
								invoice.payment_account_number ||
								invoice.payment_instructions ||
								invoice.builder_abn) && (
								<div className="border-t pt-4">
									<p className="mb-3 flex items-center gap-2 font-medium text-sm">
										<CreditCard className="h-4 w-4" />
										{PAYMENT_DETAILS_LABEL}
									</p>
									<div className="grid grid-cols-2 gap-3 text-sm">
										{invoice.payment_account_name && (
											<div>
												<p className="text-muted-foreground text-xs">
													Account Name
												</p>
												<p className="font-medium">
													{invoice.payment_account_name}
												</p>
											</div>
										)}
										{invoice.payment_bsb && (
											<div>
												<p className="text-muted-foreground text-xs">BSB</p>
												<p className="font-medium">{invoice.payment_bsb}</p>
											</div>
										)}
										{invoice.payment_account_number && (
											<div>
												<p className="text-muted-foreground text-xs">
													Account Number
												</p>
												<p className="font-medium">
													{invoice.payment_account_number}
												</p>
											</div>
										)}
										{invoice.builder_abn && (
											<div>
												<p className="text-muted-foreground text-xs">ABN</p>
												<p className="font-medium">{invoice.builder_abn}</p>
											</div>
										)}
									</div>
									{invoice.payment_instructions && (
										<div className="mt-2 text-sm">
											<p className="text-muted-foreground text-xs">
												Payment Instructions
											</p>
											<p>{invoice.payment_instructions}</p>
										</div>
									)}
								</div>
							)}
						</CardContent>
					</Card>
				</div>

				{/* Footer */}
				<div className="mt-6 text-center text-muted-foreground text-sm print:hidden">
					<p>Powered by BuildMatch</p>
				</div>
			</div>
		</div>
	);
}

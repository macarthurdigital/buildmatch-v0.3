/**
 * Builds the bundled client invoice PDF (summary page + appended subcontractor PDFs),
 * uploads to project-invoices storage, and updates client_invoices.
 * Summary page is generated with @react-pdf/renderer; append uses pdf-lib.
 */

import { renderToBuffer } from "@react-pdf/renderer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import type React from "react";
import { createElement } from "react";
import type { ClientInvoiceLineItem } from "./ClientInvoicePDF";
import { ClientInvoicePDF } from "./ClientInvoicePDF";
import { appendFileToPdfDocument } from "./pdf-utils";

const BUCKET = "project-invoices";

export interface MergeClientInvoiceParams {
	clientInvoiceId: string;
	projectId: string;
	invoiceNumber: string;
	fileUrls: string[];
}

export interface MergeClientInvoiceResult {
	bundledPdfUrl: string;
	bundledPdfName: string;
	pageCount: number;
}

export async function mergeClientInvoicePdf(
	admin: SupabaseClient,
	params: MergeClientInvoiceParams,
): Promise<MergeClientInvoiceResult> {
	const { clientInvoiceId, projectId, invoiceNumber, fileUrls } = params;

	const { data: invoiceData, error: invoiceError } = await admin
		.from("client_invoices")
		.select("*")
		.eq("id", clientInvoiceId)
		.single();

	if (invoiceError || !invoiceData) {
		throw new Error("Invoice not found");
	}

	const { data: lineItems, error: itemsError } = await admin
		.from("client_invoice_items")
		.select("*")
		.eq("client_invoice_id", clientInvoiceId);

	if (itemsError) {
		// non-fatal
	}

	const { data: builderProfile } = await admin
		.from("profiles")
		.select("company_name")
		.eq("id", invoiceData.created_by)
		.single();

	const inv = invoiceData as Record<string, unknown>;

	const clientInvoiceProps = {
		issuerCompanyName:
			builderProfile?.company_name ??
			(inv.builder_company_name as string | null) ??
			null,
		issuerAbn: inv.builder_abn != null ? String(inv.builder_abn) : null,
		issuerAddress:
			inv.builder_company_address != null &&
			String(inv.builder_company_address).trim()
				? String(inv.builder_company_address).trim()
				: null,
		invoiceNumber: String(invoiceData.invoice_number),
		invoiceDate: String(invoiceData.invoice_date),
		dueDate: invoiceData.due_date != null ? String(invoiceData.due_date) : null,
		clientName:
			invoiceData.client_name != null ? String(invoiceData.client_name) : null,
		lineItems: (lineItems ?? []).map((item: Record<string, unknown>) => ({
			description: item.description != null ? String(item.description) : null,
			amount: item.amount != null ? Number(item.amount) : 0,
			margin_percent:
				item.margin_percent != null ? Number(item.margin_percent) : 0,
			total:
				item.total != null ? Number(item.total) : (Number(item.amount) ?? 0),
		})) as ClientInvoiceLineItem[],
		subtotal: Number(invoiceData.subtotal),
		marginAmount: Number(invoiceData.margin_amount),
		gstIncluded: Boolean(inv.gst_included),
		gstAmount: Number(inv.gst_amount ?? 0),
		total: Number(invoiceData.total),
		notes: invoiceData.notes != null ? String(invoiceData.notes) : null,
		paymentAccountName:
			inv.payment_account_name != null
				? String(inv.payment_account_name)
				: null,
		paymentBsb: inv.payment_bsb != null ? String(inv.payment_bsb) : null,
		paymentAccountNumber:
			inv.payment_account_number != null
				? String(inv.payment_account_number)
				: null,
		paymentInstructions:
			inv.payment_instructions != null
				? String(inv.payment_instructions)
				: null,
	};

	const summaryBuffer = await renderToBuffer(
		createElement(ClientInvoicePDF, clientInvoiceProps) as React.ReactElement,
	);

	const mergedPdf = await PDFDocument.load(summaryBuffer);

	for (const fileUrl of fileUrls ?? []) {
		await appendFileToPdfDocument(mergedPdf, fileUrl);
	}

	const pdfBytes = await mergedPdf.save();
	const storagePath = `${projectId}/client-bundles/${clientInvoiceId}-${Date.now()}.pdf`;

	const { error: uploadError } = await admin.storage
		.from(BUCKET)
		.upload(storagePath, pdfBytes, {
			contentType: "application/pdf",
			upsert: true,
		});

	if (uploadError) {
		throw new Error(`Failed to upload merged PDF: ${uploadError.message}`);
	}

	const { data: urlData, error: urlError } = await admin.storage
		.from(BUCKET)
		.createSignedUrl(storagePath, 60 * 60 * 24 * 365);

	if (urlError) {
		throw new Error(`Failed to create signed URL: ${urlError.message}`);
	}

	const bundledPdfUrl = urlData.signedUrl;
	const bundledPdfName = `${invoiceNumber}-SubInvoices.pdf`;

	await admin
		.from("client_invoices")
		.update({
			bundled_pdf_url: bundledPdfUrl,
			bundled_pdf_name: bundledPdfName,
		})
		.eq("id", clientInvoiceId);

	return {
		bundledPdfUrl,
		bundledPdfName,
		pageCount: mergedPdf.getPageCount(),
	};
}

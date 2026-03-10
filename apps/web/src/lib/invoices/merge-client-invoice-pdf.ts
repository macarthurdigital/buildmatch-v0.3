/**
 * Builds the bundled client invoice PDF (summary page + appended subcontractor PDFs),
 * uploads to project-invoices storage, and updates client_invoices.
 * Shared logic for the Next.js API route (replaces the Supabase Edge Function).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { formatCurrency, formatDate, A4_SIZE, appendFileToPdfDocument } from "./pdf-utils";
import {
	INVOICE_TITLE,
	BILL_TO_LABEL,
	SUBTOTAL_LABEL,
	TOTAL_MARGIN_LABEL,
	GST_LABEL,
	TOTAL_DUE_LABEL,
	NOTES_LABEL,
	PAYMENT_DETAILS_LABEL,
	DATE_LABEL,
	DUE_DATE_LABEL,
} from "./invoice-template";
import {
	invoicePdfColors,
	invoicePdfFontSizes,
	invoicePdfSpacing,
	hexToRgb,
} from "./invoice-pdf-styles";

const BUCKET = "project-invoices";

function pdfRgb(hex: string) {
	const c = hexToRgb(hex);
	return rgb(c.r, c.g, c.b);
}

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
	params: MergeClientInvoiceParams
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

	const mergedPdf = await PDFDocument.create();
	const helvetica = await mergedPdf.embedFont(StandardFonts.Helvetica);
	const helveticaBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);

	const summaryPage = mergedPdf.addPage([A4_SIZE.width, A4_SIZE.height]);
	const { width, height } = summaryPage.getSize();
	let y = height - 50;

	const { data: builderProfile } = await admin
		.from("profiles")
		.select("company_name")
		.eq("id", invoiceData.created_by)
		.single();

	const inv = invoiceData as Record<string, unknown>;
	if (builderProfile?.company_name) {
		summaryPage.drawText(builderProfile.company_name, {
			x: 50,
			y,
			size: invoicePdfFontSizes.titleSize,
			font: helveticaBold,
			color: pdfRgb(invoicePdfColors.body),
		});
		let letterheadY = y - (invoicePdfSpacing.headerGap + 4);
		if (inv.builder_abn) {
			summaryPage.drawText(`ABN: ${String(inv.builder_abn)}`, {
				x: 50,
				y: letterheadY,
				size: invoicePdfFontSizes.invoiceNumberSize,
				font: helvetica,
				color: pdfRgb(invoicePdfColors.muted),
			});
			letterheadY -= 14;
		}
		if (inv.builder_company_address && String(inv.builder_company_address).trim()) {
			const addrLines = String(inv.builder_company_address).trim().split("\n").slice(0, 4);
			for (const line of addrLines) {
				summaryPage.drawText(line.substring(0, 60), {
					x: 50,
					y: letterheadY,
					size: invoicePdfFontSizes.descriptionSize,
					font: helvetica,
					color: pdfRgb(invoicePdfColors.muted),
				});
				letterheadY -= 12;
			}
		}
		y = letterheadY - 10;
	} else {
		y -= 28;
	}

	// Accent line below letterhead (reference divider colour)
	summaryPage.drawRectangle({
		x: 50,
		y: y - 2,
		width: width - 100,
		height: invoicePdfSpacing.dividerThickness,
		color: pdfRgb(invoicePdfColors.border),
	});
	y -= invoicePdfSpacing.sectionGap;

	// Body: title, number, dates (reference sizes and colours)
	summaryPage.drawText(INVOICE_TITLE.toUpperCase(), {
		x: 50,
		y,
		size: invoicePdfFontSizes.titleSize,
		font: helveticaBold,
		color: pdfRgb(invoicePdfColors.body),
	});
	summaryPage.drawText(String(invoiceData.invoice_number), {
		x: 50,
		y: y - invoicePdfSpacing.headerGap,
		size: invoicePdfFontSizes.invoiceNumberSize,
		font: helvetica,
		color: pdfRgb(invoicePdfColors.muted),
	});

	summaryPage.drawText(DATE_LABEL, {
		x: width - 150,
		y,
		size: invoicePdfFontSizes.dateLabelSize,
		font: helvetica,
		color: pdfRgb(invoicePdfColors.muted),
	});
	summaryPage.drawText(formatDate(String(invoiceData.invoice_date)), {
		x: width - 150,
		y: y - 14,
		size: invoicePdfFontSizes.dateValueSize,
		font: helveticaBold,
		color: pdfRgb(invoicePdfColors.body),
	});
	if (invoiceData.due_date) {
		summaryPage.drawText(DUE_DATE_LABEL, {
			x: width - 150,
			y: y - 35,
			size: invoicePdfFontSizes.dateLabelSize,
			font: helvetica,
			color: pdfRgb(invoicePdfColors.muted),
		});
		summaryPage.drawText(formatDate(String(invoiceData.due_date)), {
			x: width - 150,
			y: y - 49,
			size: invoicePdfFontSizes.dateValueSize,
			font: helveticaBold,
			color: pdfRgb(invoicePdfColors.body),
		});
	}
	y -= 80;

	if (invoiceData.client_name) {
		summaryPage.drawText(BILL_TO_LABEL, {
			x: 50,
			y,
			size: invoicePdfFontSizes.dateLabelSize,
			font: helvetica,
			color: pdfRgb(invoicePdfColors.muted),
		});
		summaryPage.drawText(String(invoiceData.client_name), {
			x: 50,
			y: y - 16,
			size: invoicePdfFontSizes.dateValueSize,
			font: helveticaBold,
			color: pdfRgb(invoicePdfColors.body),
		});
		y -= 50;
	}

	y -= invoicePdfSpacing.sectionGap;
	const tableLeft = 50;
	const totalsBlockLeft = width - 50 - invoicePdfSpacing.totalsBlockWidth;
	summaryPage.drawRectangle({
		x: tableLeft,
		y: y - 5,
		width: width - 100,
		height: invoicePdfSpacing.tableRowHeight + 4,
		color: pdfRgb(invoicePdfColors.tableHeaderBg),
	});
	summaryPage.drawText("Description", {
		x: tableLeft + 5,
		y: y + 5,
		size: invoicePdfFontSizes.tableHeaderSize,
		font: helveticaBold,
		color: pdfRgb(invoicePdfColors.body),
	});
	summaryPage.drawText("Amount", {
		x: 280,
		y: y + 5,
		size: invoicePdfFontSizes.tableHeaderSize,
		font: helveticaBold,
		color: pdfRgb(invoicePdfColors.body),
	});
	summaryPage.drawText("Margin", {
		x: 370,
		y: y + 5,
		size: invoicePdfFontSizes.tableHeaderSize,
		font: helveticaBold,
		color: pdfRgb(invoicePdfColors.body),
	});
	summaryPage.drawText("Total", {
		x: 470,
		y: y + 5,
		size: invoicePdfFontSizes.tableHeaderSize,
		font: helveticaBold,
		color: pdfRgb(invoicePdfColors.body),
	});
	y -= invoicePdfSpacing.tableRowHeight + 4;
	// Thin line under header
	summaryPage.drawLine({
		start: { x: tableLeft, y },
		end: { x: width - 50, y },
		thickness: invoicePdfSpacing.dividerThickness,
		color: pdfRgb(invoicePdfColors.border),
	});
	y -= invoicePdfSpacing.totalsGap;

	const items = lineItems ?? [];
	for (const item of items) {
		const desc = (item as { description?: string }).description ?? "-";
		const truncatedDesc =
			desc.length > 35 ? desc.substring(0, 32) + "..." : desc;
		const amount = Number((item as { amount?: number }).amount);
		const marginPercent = (item as { margin_percent?: number }).margin_percent ?? 0;
		const total = Number((item as { total?: number }).total ?? amount);
		summaryPage.drawText(truncatedDesc, {
			x: tableLeft + 5,
			y,
			size: invoicePdfFontSizes.tableCellSize,
			font: helvetica,
			color: pdfRgb(invoicePdfColors.body),
		});
		summaryPage.drawText(formatCurrency(amount), {
			x: 280,
			y,
			size: invoicePdfFontSizes.tableCellSize,
			font: helvetica,
			color: pdfRgb(invoicePdfColors.body),
		});
		summaryPage.drawText(`${marginPercent}%`, {
			x: 370,
			y,
			size: invoicePdfFontSizes.tableCellSize,
			font: helvetica,
			color: pdfRgb(invoicePdfColors.muted),
		});
		summaryPage.drawText(formatCurrency(total), {
			x: 470,
			y,
			size: invoicePdfFontSizes.tableCellSize,
			font: helveticaBold,
			color: pdfRgb(invoicePdfColors.body),
		});
		y -= invoicePdfSpacing.tableRowHeight;
	}

	y -= invoicePdfSpacing.sectionGap;
	// Totals block: thin line above, right-aligned
	summaryPage.drawLine({
		start: { x: totalsBlockLeft, y: y + 10 },
		end: { x: width - 50, y: y + 10 },
		thickness: invoicePdfSpacing.dividerThickness,
		color: pdfRgb(invoicePdfColors.border),
	});
	summaryPage.drawText(SUBTOTAL_LABEL, {
		x: totalsBlockLeft + 20,
		y,
		size: invoicePdfFontSizes.totalsLabelSize,
		font: helvetica,
		color: pdfRgb(invoicePdfColors.muted),
	});
	summaryPage.drawText(formatCurrency(Number(invoiceData.subtotal)), {
		x: width - 50 - 80,
		y,
		size: invoicePdfFontSizes.totalsValueSize,
		font: helvetica,
		color: pdfRgb(invoicePdfColors.body),
	});
	y -= invoicePdfSpacing.totalsGap;
	summaryPage.drawText(TOTAL_MARGIN_LABEL, {
		x: totalsBlockLeft + 20,
		y,
		size: invoicePdfFontSizes.totalsLabelSize,
		font: helvetica,
		color: pdfRgb(invoicePdfColors.muted),
	});
	summaryPage.drawText(formatCurrency(Number(invoiceData.margin_amount)), {
		x: width - 50 - 80,
		y,
		size: invoicePdfFontSizes.totalsValueSize,
		font: helvetica,
		color: pdfRgb(invoicePdfColors.body),
	});
	y -= invoicePdfSpacing.totalsGap;

	const gstIncluded = Boolean(inv.gst_included);
	const gstAmount = Number(inv.gst_amount ?? 0);
	if (gstIncluded && gstAmount > 0) {
		summaryPage.drawText(GST_LABEL, {
			x: totalsBlockLeft + 20,
			y,
			size: invoicePdfFontSizes.totalsLabelSize,
			font: helvetica,
			color: pdfRgb(invoicePdfColors.muted),
		});
		summaryPage.drawText(formatCurrency(gstAmount), {
			x: width - 50 - 80,
			y,
			size: invoicePdfFontSizes.totalsValueSize,
			font: helvetica,
			color: pdfRgb(invoicePdfColors.body),
		});
		y -= invoicePdfSpacing.totalsGap;
	}

	y -= 7;
	summaryPage.drawLine({
		start: { x: totalsBlockLeft, y: y + 10 },
		end: { x: width - 50, y: y + 10 },
		thickness: invoicePdfSpacing.dividerThickness,
		color: pdfRgb(invoicePdfColors.border),
	});
	summaryPage.drawText(gstIncluded && gstAmount > 0 ? TOTAL_DUE_LABEL : "Total Due", {
		x: totalsBlockLeft + 20,
		y,
		size: invoicePdfFontSizes.totalDueSize,
		font: helveticaBold,
		color: pdfRgb(invoicePdfColors.body),
	});
	summaryPage.drawText(formatCurrency(Number(invoiceData.total)), {
		x: width - 50 - 80,
		y,
		size: invoicePdfFontSizes.totalDueSize,
		font: helveticaBold,
		color: pdfRgb(invoicePdfColors.body),
	});

	if (invoiceData.notes) {
		y -= 50;
		summaryPage.drawText(NOTES_LABEL, {
			x: 50,
			y,
			size: invoicePdfFontSizes.dateLabelSize,
			font: helvetica,
			color: pdfRgb(invoicePdfColors.muted),
		});
		y -= 16;
		const noteLines = String(invoiceData.notes).split("\n").slice(0, 3);
		for (const line of noteLines) {
			summaryPage.drawText(line.substring(0, 80), {
				x: 50,
				y,
				size: invoicePdfFontSizes.tableCellSize,
				font: helvetica,
				color: pdfRgb(invoicePdfColors.body),
			});
			y -= 14;
		}
	}

	if (
		inv.payment_account_name ||
		inv.payment_bsb ||
		inv.payment_account_number
	) {
		y -= 40;
		summaryPage.drawText(PAYMENT_DETAILS_LABEL, {
			x: 50,
			y,
			size: invoicePdfFontSizes.tableHeaderSize,
			font: helveticaBold,
			color: pdfRgb(invoicePdfColors.body),
		});
		y -= 18;
		if (inv.payment_account_name) {
			summaryPage.drawText(
				`Account Name: ${String(inv.payment_account_name)}`,
				{ x: 50, y, size: invoicePdfFontSizes.tableCellSize, font: helvetica, color: pdfRgb(invoicePdfColors.body) }
			);
			y -= 14;
		}
		if (inv.payment_bsb) {
			summaryPage.drawText(`BSB: ${String(inv.payment_bsb)}`, {
				x: 50,
				y,
				size: invoicePdfFontSizes.tableCellSize,
				font: helvetica,
				color: pdfRgb(invoicePdfColors.body),
			});
			y -= 14;
		}
		if (inv.payment_account_number) {
			summaryPage.drawText(
				`Account Number: ${String(inv.payment_account_number)}`,
				{ x: 50, y, size: invoicePdfFontSizes.tableCellSize, font: helvetica, color: pdfRgb(invoicePdfColors.body) }
			);
			y -= 14;
		}
		if (inv.payment_instructions) {
			summaryPage.drawText(
				String(inv.payment_instructions).substring(0, 80),
				{ x: 50, y, size: invoicePdfFontSizes.tableCellSize, font: helvetica, color: pdfRgb(invoicePdfColors.body) }
			);
			y -= 14;
		}
	}

	summaryPage.drawText("Supporting documentation attached", {
		x: 50,
		y: 40,
		size: invoicePdfFontSizes.descriptionSize,
		font: helvetica,
		color: pdfRgb(invoicePdfColors.muted),
	});

	// Append subcontractor invoice files
	if (fileUrls?.length) {
		for (const fileUrl of fileUrls) {
			await appendFileToPdfDocument(mergedPdf, fileUrl);
		}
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

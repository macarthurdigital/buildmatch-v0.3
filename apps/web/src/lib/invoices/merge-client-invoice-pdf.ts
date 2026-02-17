/**
 * Builds the bundled client invoice PDF (summary page + appended subcontractor PDFs),
 * uploads to project-invoices storage, and updates client_invoices.
 * Shared logic for the Next.js API route (replaces the Supabase Edge Function).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { formatCurrency, formatDate, A4_SIZE } from "./pdf-utils";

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
			size: 16,
			font: helveticaBold,
			color: rgb(0.2, 0.2, 0.2),
		});
		if (inv.builder_abn) {
			summaryPage.drawText(`ABN: ${String(inv.builder_abn)}`, {
				x: 50,
				y: y - 18,
				size: 10,
				font: helvetica,
				color: rgb(0.5, 0.5, 0.5),
			});
			y -= 40;
		} else {
			y -= 28;
		}
	}

	summaryPage.drawText("INVOICE", {
		x: 50,
		y,
		size: 28,
		font: helveticaBold,
		color: rgb(0.1, 0.1, 0.1),
	});
	summaryPage.drawText(String(invoiceData.invoice_number), {
		x: 50,
		y: y - 25,
		size: 14,
		font: helvetica,
		color: rgb(0.4, 0.4, 0.4),
	});

	summaryPage.drawText("Date", {
		x: width - 150,
		y,
		size: 10,
		font: helvetica,
		color: rgb(0.4, 0.4, 0.4),
	});
	summaryPage.drawText(formatDate(String(invoiceData.invoice_date)), {
		x: width - 150,
		y: y - 14,
		size: 12,
		font: helveticaBold,
		color: rgb(0.1, 0.1, 0.1),
	});
	if (invoiceData.due_date) {
		summaryPage.drawText("Due Date", {
			x: width - 150,
			y: y - 35,
			size: 10,
			font: helvetica,
			color: rgb(0.4, 0.4, 0.4),
		});
		summaryPage.drawText(formatDate(String(invoiceData.due_date)), {
			x: width - 150,
			y: y - 49,
			size: 12,
			font: helveticaBold,
			color: rgb(0.1, 0.1, 0.1),
		});
	}
	y -= 80;

	if (invoiceData.client_name) {
		summaryPage.drawText("Bill To", {
			x: 50,
			y,
			size: 10,
			font: helvetica,
			color: rgb(0.4, 0.4, 0.4),
		});
		summaryPage.drawText(String(invoiceData.client_name), {
			x: 50,
			y: y - 16,
			size: 14,
			font: helveticaBold,
			color: rgb(0.1, 0.1, 0.1),
		});
		y -= 50;
	}

	y -= 20;
	summaryPage.drawRectangle({
		x: 50,
		y: y - 5,
		width: width - 100,
		height: 25,
		color: rgb(0.95, 0.95, 0.95),
	});
	summaryPage.drawText("Description", {
		x: 55,
		y: y + 5,
		size: 10,
		font: helveticaBold,
		color: rgb(0.3, 0.3, 0.3),
	});
	summaryPage.drawText("Amount", {
		x: 280,
		y: y + 5,
		size: 10,
		font: helveticaBold,
		color: rgb(0.3, 0.3, 0.3),
	});
	summaryPage.drawText("Margin", {
		x: 370,
		y: y + 5,
		size: 10,
		font: helveticaBold,
		color: rgb(0.3, 0.3, 0.3),
	});
	summaryPage.drawText("Total", {
		x: 470,
		y: y + 5,
		size: 10,
		font: helveticaBold,
		color: rgb(0.3, 0.3, 0.3),
	});
	y -= 30;

	const items = lineItems ?? [];
	for (const item of items) {
		const desc = (item as { description?: string }).description ?? "-";
		const truncatedDesc =
			desc.length > 35 ? desc.substring(0, 32) + "..." : desc;
		const amount = Number((item as { amount?: number }).amount);
		const marginPercent = (item as { margin_percent?: number }).margin_percent ?? 0;
		const total = Number((item as { total?: number }).total ?? amount);
		summaryPage.drawText(truncatedDesc, {
			x: 55,
			y,
			size: 10,
			font: helvetica,
			color: rgb(0.1, 0.1, 0.1),
		});
		summaryPage.drawText(formatCurrency(amount), {
			x: 280,
			y,
			size: 10,
			font: helvetica,
			color: rgb(0.1, 0.1, 0.1),
		});
		summaryPage.drawText(`${marginPercent}%`, {
			x: 370,
			y,
			size: 10,
			font: helvetica,
			color: rgb(0.5, 0.5, 0.5),
		});
		summaryPage.drawText(formatCurrency(total), {
			x: 470,
			y,
			size: 10,
			font: helveticaBold,
			color: rgb(0.1, 0.1, 0.1),
		});
		y -= 22;
	}

	y -= 20;
	summaryPage.drawLine({
		start: { x: 350, y: y + 10 },
		end: { x: width - 50, y: y + 10 },
		thickness: 1,
		color: rgb(0.8, 0.8, 0.8),
	});
	summaryPage.drawText("Subtotal", {
		x: 370,
		y,
		size: 10,
		font: helvetica,
		color: rgb(0.4, 0.4, 0.4),
	});
	summaryPage.drawText(
		formatCurrency(Number(invoiceData.subtotal)),
		{ x: 470, y, size: 10, font: helvetica, color: rgb(0.1, 0.1, 0.1) }
	);
	y -= 18;
	summaryPage.drawText("Total Margin", {
		x: 370,
		y,
		size: 10,
		font: helvetica,
		color: rgb(0.4, 0.4, 0.4),
	});
	summaryPage.drawText(
		formatCurrency(Number(invoiceData.margin_amount)),
		{ x: 470, y, size: 10, font: helvetica, color: rgb(0.1, 0.1, 0.1) }
	);
	y -= 25;
	summaryPage.drawLine({
		start: { x: 350, y: y + 10 },
		end: { x: width - 50, y: y + 10 },
		thickness: 2,
		color: rgb(0.1, 0.1, 0.1),
	});
	summaryPage.drawText("Total Due", {
		x: 370,
		y,
		size: 12,
		font: helveticaBold,
		color: rgb(0.1, 0.1, 0.1),
	});
	summaryPage.drawText(formatCurrency(Number(invoiceData.total)), {
		x: 470,
		y,
		size: 12,
		font: helveticaBold,
		color: rgb(0.1, 0.1, 0.1),
	});

	if (invoiceData.notes) {
		y -= 50;
		summaryPage.drawText("Notes", {
			x: 50,
			y,
			size: 10,
			font: helvetica,
			color: rgb(0.4, 0.4, 0.4),
		});
		y -= 16;
		const noteLines = String(invoiceData.notes).split("\n").slice(0, 3);
		for (const line of noteLines) {
			summaryPage.drawText(line.substring(0, 80), {
				x: 50,
				y,
				size: 10,
				font: helvetica,
				color: rgb(0.3, 0.3, 0.3),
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
		summaryPage.drawText("Payment Details", {
			x: 50,
			y,
			size: 11,
			font: helveticaBold,
			color: rgb(0.2, 0.2, 0.2),
		});
		y -= 18;
		if (inv.payment_account_name) {
			summaryPage.drawText(
				`Account Name: ${String(inv.payment_account_name)}`,
				{ x: 50, y, size: 10, font: helvetica, color: rgb(0.3, 0.3, 0.3) }
			);
			y -= 14;
		}
		if (inv.payment_bsb) {
			summaryPage.drawText(`BSB: ${String(inv.payment_bsb)}`, {
				x: 50,
				y,
				size: 10,
				font: helvetica,
				color: rgb(0.3, 0.3, 0.3),
			});
			y -= 14;
		}
		if (inv.payment_account_number) {
			summaryPage.drawText(
				`Account Number: ${String(inv.payment_account_number)}`,
				{ x: 50, y, size: 10, font: helvetica, color: rgb(0.3, 0.3, 0.3) }
			);
			y -= 14;
		}
		if (inv.payment_instructions) {
			summaryPage.drawText(
				String(inv.payment_instructions).substring(0, 80),
				{ x: 50, y, size: 10, font: helvetica, color: rgb(0.3, 0.3, 0.3) }
			);
			y -= 14;
		}
	}

	summaryPage.drawText("Supporting documentation attached", {
		x: 50,
		y: 40,
		size: 9,
		font: helvetica,
		color: rgb(0.5, 0.5, 0.5),
	});

	// Append subcontractor invoice files
	if (fileUrls?.length) {
		for (const fileUrl of fileUrls) {
			try {
				const response = await fetch(fileUrl);
				if (!response.ok) continue;
				const contentType = response.headers.get("content-type") ?? "";
				const fileBytes = await response.arrayBuffer();
				if (
					contentType.includes("pdf") ||
					fileUrl.toLowerCase().endsWith(".pdf")
				) {
					const pdf = await PDFDocument.load(fileBytes);
					const pages = await mergedPdf.copyPages(
						pdf,
						pdf.getPageIndices()
					);
					for (const page of pages) mergedPdf.addPage(page);
				} else if (
					contentType.includes("image") ||
					/\.(jpg|jpeg|png|webp)$/i.test(fileUrl)
				) {
					const page = mergedPdf.addPage();
					const pw = A4_SIZE.width;
					const ph = A4_SIZE.height;
					const image = contentType.includes("png")
						? await mergedPdf.embedPng(fileBytes)
						: await mergedPdf.embedJpg(fileBytes);
					const scale = Math.min(
						(pw - 40) / image.width,
						(ph - 40) / image.height
					);
					page.drawImage(image, {
						x: (pw - image.width * scale) / 2,
						y: (ph - image.height * scale) / 2,
						width: image.width * scale,
						height: image.height * scale,
					});
				}
			} catch {
				// skip failed attachments
			}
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

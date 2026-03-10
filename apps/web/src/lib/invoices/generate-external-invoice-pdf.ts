/**
 * Client-safe: generates a real vector PDF for an external job invoice using pdf-lib.
 * Replaces the html2canvas → image approach so the PDF has selectable text.
 */

import { PDFDocument, rgb, StandardFonts, type RGB, type PDFFont } from "pdf-lib";
import { A4_SIZE, formatCurrency, formatDate } from "./pdf-utils";
import {
	INVOICE_TITLE,
	GST_LABEL,
	SUBTOTAL_LABEL,
	TOTAL_INC_GST_LABEL,
	DATE_LABEL,
	DUE_DATE_LABEL,
} from "./invoice-template";
import {
	invoicePdfColors,
	invoicePdfFontSizes,
	invoicePdfSpacing,
	hexToRgb,
} from "./invoice-pdf-styles";

const MARGIN = 50;
const PAGE_WIDTH = A4_SIZE.width;
const PAGE_HEIGHT = A4_SIZE.height;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

export interface ExternalInvoiceLineItem {
	description?: string | null;
	amount?: number;
	quantity?: number;
	total?: number;
}

export interface GenerateExternalInvoicePdfParams {
	invoiceNumber: string;
	invoiceDate: string;
	dueDate?: string | null;
	/** Job or description subtitle shown under invoice number */
	subtitle?: string | null;
	lineItems: ExternalInvoiceLineItem[];
	/** Subtotal ex-GST */
	subtotal: number;
	gstAmount: number;
	totalIncGst: number;
	gstIncluded: boolean;
	/** Issuer company details */
	issuerCompanyName?: string | null;
	issuerAbn?: string | null;
	issuerAddress?: string | null;
}

function c(hex: string): RGB {
	const { r, g, b } = hexToRgb(hex);
	return rgb(r, g, b);
}

/** Right-align text at given x by measuring width first */
function drawTextRight(
	page: ReturnType<PDFDocument["addPage"]>,
	text: string,
	rightEdgeX: number,
	y: number,
	size: number,
	font: PDFFont,
	color: RGB,
) {
	const width = font.widthOfTextAtSize(text, size);
	page.drawText(text, { x: rightEdgeX - width, y, size, font, color });
}

function sanitizeText(text: string): string {
	// Keep printable ASCII (0x20–0x7e). Replace everything else with a plain space.
	return text.replace(/[^\x20-\x7e]/g, " ").trim();
}

/** Ensure a coordinate is a valid number (pdf-lib rejects NaN) */
function safeCoord(val: number): number {
	const n = Number(val);
	return Number.isFinite(n) ? n : 0;
}

/** Draw text only when the sanitized string is non-empty */
function safeDraw(
	page: ReturnType<PDFDocument["addPage"]>,
	text: string,
	options: Parameters<ReturnType<PDFDocument["addPage"]>["drawText"]>[1],
) {
	const safe = sanitizeText(text);
	if (safe.length > 0) {
		page.drawText(safe, options);
	}
}

export async function generateExternalInvoicePdf(
	params: GenerateExternalInvoicePdfParams,
): Promise<Uint8Array> {
	const {
		invoiceNumber,
		invoiceDate,
		dueDate,
		subtitle,
		lineItems,
		subtotal,
		gstAmount,
		totalIncGst,
		gstIncluded,
		issuerCompanyName,
		issuerAbn,
		issuerAddress,
	} = params;

	const doc = await PDFDocument.create();
	const regular = await doc.embedFont(StandardFonts.Helvetica);
	const bold = await doc.embedFont(StandardFonts.HelveticaBold);

	const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
	let y = PAGE_HEIGHT - MARGIN;

	// Defensive: ensure style constants are numbers (avoids NaN from undefined)
	const fs = {
		titleSize: invoicePdfFontSizes.titleSize ?? 16,
		invoiceNumberSize: invoicePdfFontSizes.invoiceNumberSize ?? 16,
		descriptionSize: invoicePdfFontSizes.descriptionSize ?? 12,
		dateLabelSize: invoicePdfFontSizes.dateLabelSize ?? 10,
		dateValueSize: invoicePdfFontSizes.dateValueSize ?? 12,
		tableHeaderSize: invoicePdfFontSizes.tableHeaderSize ?? 12,
		tableCellSize: invoicePdfFontSizes.tableCellSize ?? 14,
		totalsLabelSize: invoicePdfFontSizes.totalsLabelSize ?? 12,
		totalsValueSize: invoicePdfFontSizes.totalsValueSize ?? 12,
		totalDueSize: invoicePdfFontSizes.totalDueSize ?? 12,
		totalDueValueSize: invoicePdfFontSizes.totalDueValueSize ?? 12,
	};
	const sp = {
		headerGap: invoicePdfSpacing.headerGap ?? 6,
		sectionGap: invoicePdfSpacing.sectionGap ?? 24,
		tableRowHeight: invoicePdfSpacing.tableRowHeight ?? 44,
		tableHeaderPadding: invoicePdfSpacing.tableHeaderPadding ?? 12,
		totalsGap: invoicePdfSpacing.totalsGap ?? 6,
		totalsBlockWidth: invoicePdfSpacing.totalsBlockWidth ?? 256,
		dividerThickness: invoicePdfSpacing.dividerThickness ?? 1,
		tableToTotalsGap: invoicePdfSpacing.tableToTotalsGap ?? 24,
		totalsDividerMargin: invoicePdfSpacing.totalsDividerMargin ?? 8,
	};

	const bodyColor = c(invoicePdfColors.body);
	const mutedColor = c(invoicePdfColors.muted);
	const borderColor = c(invoicePdfColors.border);
	const tableHeaderBgColor = c(invoicePdfColors.tableHeaderBg);
	const totalsDividerColor = c(invoicePdfColors.totalsTotalDivider);

	// ── Letterhead ──────────────────────────────────────────────────────────
	if (issuerCompanyName || issuerAbn || issuerAddress) {
		if (issuerCompanyName) {
			safeDraw(page, issuerCompanyName, {
				x: MARGIN,
				y,
				size: fs.invoiceNumberSize,
				font: bold,
				color: bodyColor,
			});
			y -= fs.invoiceNumberSize + sp.headerGap;
		}
		if (issuerAbn) {
			safeDraw(page, `ABN: ${issuerAbn}`, {
				x: MARGIN,
				y,
				size: fs.descriptionSize,
				font: regular,
				color: mutedColor,
			});
			y -= fs.descriptionSize + sp.headerGap;
		}
		if (issuerAddress) {
			const lines = sanitizeText(issuerAddress).split(/\r?\n/).slice(0, 4);
			for (const line of lines) {
				const trimmed = line.slice(0, 70);
				if (trimmed) {
					page.drawText(trimmed, {
						x: MARGIN,
						y,
						size: fs.descriptionSize,
						font: regular,
						color: mutedColor,
					});
				}
				y -= fs.descriptionSize + sp.headerGap;
			}
		}
		// Divider below letterhead
		y -= 8;
		const lineY1 = safeCoord(y);
		page.drawLine({
			start: { x: MARGIN, y: lineY1 },
			end: { x: PAGE_WIDTH - MARGIN, y: lineY1 },
			thickness: sp.dividerThickness,
			color: borderColor,
		});
		y -= sp.sectionGap;
	}

	// ── Header: left (title/number/subtitle) + right (date) ─────────────────
	const headerStartY = y;
	const rightEdge = PAGE_WIDTH - MARGIN;

	// Left column
	safeDraw(page, INVOICE_TITLE.toUpperCase(), {
		x: MARGIN,
		y,
		size: fs.titleSize,
		font: bold,
		color: bodyColor,
	});
	y -= fs.titleSize + sp.headerGap;

	safeDraw(page, invoiceNumber, {
		x: MARGIN,
		y,
		size: fs.invoiceNumberSize,
		font: regular,
		color: mutedColor,
	});
	y -= fs.invoiceNumberSize + sp.headerGap;

	if (subtitle) {
		const safeSub = sanitizeText(subtitle).slice(0, 60);
		if (safeSub) {
			page.drawText(safeSub, {
				x: MARGIN,
				y,
				size: fs.descriptionSize,
				font: regular,
				color: mutedColor,
			});
		}
		y -= fs.descriptionSize + sp.headerGap;
	}

	// Right column (aligned to headerStartY)
	let rightY = headerStartY;
	const formattedDate = sanitizeText(formatDate(invoiceDate)) || invoiceDate.slice(0, 10);

	const dateLabelW = regular.widthOfTextAtSize(DATE_LABEL, fs.dateLabelSize);
	page.drawText(DATE_LABEL, {
		x: rightEdge - dateLabelW,
		y: rightY,
		size: fs.dateLabelSize,
		font: regular,
		color: mutedColor,
	});
	rightY -= fs.dateLabelSize + sp.headerGap;

	drawTextRight(page, formattedDate, rightEdge, rightY, fs.dateValueSize, bold, bodyColor);
	rightY -= fs.dateValueSize + sp.headerGap;

	if (dueDate) {
		const dueLabelW = regular.widthOfTextAtSize(DUE_DATE_LABEL, fs.dateLabelSize);
		page.drawText(DUE_DATE_LABEL, {
			x: rightEdge - dueLabelW,
			y: rightY,
			size: fs.dateLabelSize,
			font: regular,
			color: mutedColor,
		});
		rightY -= fs.dateLabelSize + sp.headerGap;
		const formattedDue = sanitizeText(formatDate(dueDate)) || dueDate.slice(0, 10);
		drawTextRight(page, formattedDue, rightEdge, rightY, fs.dateValueSize, bold, bodyColor);
	}

	// Divider below header
	y = safeCoord(Math.min(y, rightY) - sp.sectionGap);
	page.drawLine({
		start: { x: MARGIN, y },
		end: { x: PAGE_WIDTH - MARGIN, y },
		thickness: sp.dividerThickness,
		color: borderColor,
	});
	y -= sp.sectionGap;

	// ── Table ─────────────────────────────────────────────────────────────────
	// Column x positions
	const colDesc = MARGIN;
	const colQty = MARGIN + CONTENT_WIDTH * 0.5;
	const colAmt = MARGIN + CONTENT_WIDTH * 0.65;
	const rowHeight = sp.tableRowHeight;

	

	const hdrY = y - 2;
	page.drawText("Description", { x: colDesc + 4, y: hdrY, size: fs.tableHeaderSize, font: bold, color: bodyColor });
	drawTextRight(page, "Quantity", colQty + CONTENT_WIDTH * 0.13 - 4, hdrY, fs.tableHeaderSize, bold, bodyColor);
	drawTextRight(page, "Amount", colAmt + CONTENT_WIDTH * 0.14 - 4, hdrY, fs.tableHeaderSize, bold, bodyColor);
	drawTextRight(page, "Total", rightEdge - 4, hdrY, fs.tableHeaderSize, bold, bodyColor);
	y -= rowHeight;

	// Thin line under header
	const headerLineY = safeCoord(y + 4);
	page.drawLine({
		start: { x: MARGIN, y: headerLineY },
		end: { x: PAGE_WIDTH - MARGIN, y: headerLineY },
		thickness: sp.dividerThickness,
		color: borderColor,
	});

	// Table rows
	for (const item of lineItems) {
		const qty = item.quantity ?? 1;
		const amt = item.amount ?? 0;
		const total = item.total ?? amt * qty;
		const desc = sanitizeText(item.description ?? "-").slice(0, 45) || "-";

		const cellY = y - sp.tableHeaderPadding;
		page.drawText(desc, { x: colDesc + 4, y: cellY, size: fs.tableCellSize, font: regular, color: bodyColor });
		drawTextRight(page, String(qty), colQty + CONTENT_WIDTH * 0.13 - 4, cellY, fs.tableCellSize, regular, bodyColor);
		drawTextRight(page, formatCurrency(amt), colAmt + CONTENT_WIDTH * 0.14 - 4, cellY, fs.tableCellSize, regular, bodyColor);
		drawTextRight(page, formatCurrency(total), rightEdge - 4, cellY, fs.tableCellSize, bold, bodyColor);
		y -= rowHeight;
	}

	// ── Totals block (right-aligned) ──────────────────────────────────────────
	y -= sp.tableToTotalsGap;
	const totalsLeft = PAGE_WIDTH - MARGIN - sp.totalsBlockWidth;

	// Top divider
	const topDividerY = safeCoord(y + 16);
	page.drawLine({
		start: { x: totalsLeft, y: topDividerY },
		end: { x: rightEdge, y: topDividerY },
		thickness: sp.dividerThickness,
		color: borderColor,
	});

	// Subtotal row
	page.drawText(SUBTOTAL_LABEL, { x: totalsLeft, y, size: fs.totalsLabelSize, font: regular, color: mutedColor });
	drawTextRight(page, formatCurrency(subtotal), rightEdge, y, fs.totalsValueSize, regular, bodyColor);
	y -= fs.totalsLabelSize + sp.totalsGap + 2;

	// GST row
	if (gstIncluded && gstAmount > 0) {
		page.drawText(GST_LABEL, { x: totalsLeft, y, size: fs.totalsLabelSize, font: regular, color: mutedColor });
		drawTextRight(page, formatCurrency(gstAmount), rightEdge, y, fs.totalsValueSize, regular, bodyColor);
		y -= fs.totalsLabelSize + sp.totalsGap + 2;
	}

	// Divider above total
	y -= sp.totalsDividerMargin;
	const totalDividerY = safeCoord(y + 6);
	page.drawLine({
		start: { x: totalsLeft, y: totalDividerY },
		end: { x: rightEdge, y: totalDividerY },
		thickness: sp.dividerThickness,
		color: totalsDividerColor,
	});
	y -= sp.totalsDividerMargin;

	// Total (inc. GST) row
	const totalLabel = gstIncluded && gstAmount > 0 ? TOTAL_INC_GST_LABEL : "Total";
	page.drawText(totalLabel, { x: totalsLeft, y, size: fs.totalDueSize, font: bold, color: bodyColor });
	drawTextRight(page, formatCurrency(totalIncGst), rightEdge, y, fs.totalDueValueSize, bold, bodyColor);

	return doc.save();
}

/** Triggers a browser file download for the given bytes */
export function downloadBytesAsPdf(bytes: Uint8Array, filename: string): void {
	const blob = new Blob([bytes], { type: "application/pdf" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
}

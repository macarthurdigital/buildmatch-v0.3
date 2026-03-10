/**
 * Server-only: generates a single-page payment invoice PDF (contract-style) with
 * builder and subcontractor business name and ABN. Styling matches contract-pdf.ts.
 * Used by ensure-stripe-invoice-in-depot on payment_intent.succeeded.
 */

import { PDFDocument, rgb, StandardFonts, type RGB, type PDFFont } from "pdf-lib";
import { formatCurrency, formatDate } from "./pdf-utils";
import { INVOICE_TITLE } from "./invoice-template";
import {
	invoicePdfColors,
	invoicePdfFontSizes,
	invoicePdfSpacing,
	hexToRgb,
} from "./invoice-pdf-styles";
import {
	type PlatformFeeCents,
	PLATFORM_FEE_LABEL,
	platformFeeCentsToDollars,
} from "@/lib/platform-fees";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;
const LABEL_WIDTH = 130;
const contentWidth = PAGE_WIDTH - MARGIN * 2;

function pdfRgb(hex: string): RGB {
	const c = hexToRgb(hex);
	return rgb(c.r, c.g, c.b);
}

/** A single line item from a rate schedule or cost-plus bid */
export interface InvoiceLineItem {
	description: string;
	unit?: string;
	/** Unit rate in dollars */
	unitRate: number;
	quantity: number;
	/** Pre-computed line total in dollars (unitRate * quantity) */
	lineTotal: number;
}

export interface PaymentInvoicePdfParams {
	/** Amount in cents */
	amount: number;
	paidAt: Date | string;
	description: string;
	stripePaymentIntentId: string;
	/** Platform fee in cents; when > 0 invoice shows itemised work + fee + total */
	applicationFeeAmountCents?: PlatformFeeCents;
	/** Stripe processing fee in cents; when present shown as separate line item */
	stripeFeeAmountCents?: number;
	/** Payer (builder) */
	builder: ContractPdfBuilder | null;
	/** Payee (subcontractor) */
	subcontractor: ContractPdfSubcontractor | null;
	/** Optional: for invoice reference e.g. INV-ABC12345 */
	jobId?: string;
	/** Rate schedule or cost-plus line items; when present replaces single description row */
	lineItems?: InvoiceLineItem[];
}

/**
 * Returns PDF bytes for a single A4 payment invoice with builder and subcontractor details.
 * Styling matches reference invoice (invoice-pdf-styles): same colours, typography, and totals block.
 */
export async function generatePaymentInvoicePdf(
	params: PaymentInvoicePdfParams
): Promise<Uint8Array> {
	const {
		amount,
		paidAt,
		description,
		stripePaymentIntentId,
		applicationFeeAmountCents = 0,
		stripeFeeAmountCents = 0,
		builder,
		subcontractor,
		jobId,
		lineItems,
	} = params;

	const doc = await PDFDocument.create();
	const helvetica = await doc.embedFont(StandardFonts.Helvetica);
	const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);

	// Reference invoice palette (single source of truth)
	const bodyColor = pdfRgb(invoicePdfColors.body);
	const mutedColor = pdfRgb(invoicePdfColors.muted);
	const borderColor = pdfRgb(invoicePdfColors.border);
	const tableHeaderBgColor = pdfRgb(invoicePdfColors.tableHeaderBg);

	let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
	let y = PAGE_HEIGHT - MARGIN;

	function drawText(
		text: string,
		x: number,
		yPos: number,
		size: number,
		font: PDFFont = helvetica,
		color: RGB = bodyColor
	) {
		const safe = text
			.replace(/[\r\n]+/g, " ")
			.replace(/[^\x20-\x7e\xa0-\xff]/gi, "");
		page.drawText(safe, { x, y: yPos, size, font, color });
	}

	function drawLine(yPos: number, color: RGB = borderColor, thickness = 0.75) {
		page.drawLine({
			start: { x: MARGIN, y: yPos },
			end: { x: PAGE_WIDTH - MARGIN, y: yPos },
			thickness,
			color,
		});
	}

	function wrapText(
		text: string,
		maxWidth: number,
		fontSize: number,
		font: PDFFont = helvetica
	): string[] {
		const sanitized = text
			.replace(/[\r\n]+/g, " ")
			.replace(/[^\x20-\x7e\xa0-\xff]/gi, "");
		const words = sanitized.split(" ").filter((w) => w.length > 0);
		const lines: string[] = [];
		let currentLine = "";
		for (const word of words) {
			const testLine = currentLine ? `${currentLine} ${word}` : word;
			const width = font.widthOfTextAtSize(testLine, fontSize);
			if (width > maxWidth && currentLine) {
				lines.push(currentLine);
				currentLine = word;
			} else {
				currentLine = testLine;
			}
		}
		if (currentLine) lines.push(currentLine);
		return lines;
	}

	function drawSectionHeader(title: string) {
		page.drawRectangle({
			x: MARGIN,
			y: y - 2,
			width: 3,
			height: 16,
			color: borderColor,
		});
		drawText(title.toUpperCase(), MARGIN + 12, y, invoicePdfFontSizes.tableHeaderSize, helveticaBold, bodyColor);
		y -= 20;
		drawLine(y, borderColor, invoicePdfSpacing.dividerThickness);
		y -= 14;
	}

	function drawFieldPair(label: string, value: string) {
		drawText(label, MARGIN + 4, y, invoicePdfFontSizes.totalsLabelSize, helvetica, mutedColor);
		const valueLines = wrapText(
			value,
			contentWidth - LABEL_WIDTH - 10,
			invoicePdfFontSizes.tableCellSize,
			helvetica
		);
		for (let i = 0; i < valueLines.length; i++) {
			if (i > 0) y -= 13;
			drawText(valueLines[i], MARGIN + LABEL_WIDTH, y, invoicePdfFontSizes.tableCellSize, helvetica, bodyColor);
		}
		y -= 16;
	}

	const shortRef = jobId
		? `INV-${jobId.substring(0, 8).toUpperCase()}`
		: `INV-${stripePaymentIntentId.substring(0, 12)}`;
	const formattedDate = formatDate(paidAt);

	// ── Header (match contract) ──
	const headerHeight = 70;
	const headerTop = PAGE_HEIGHT - headerHeight;

	page.drawRectangle({
		x: 0,
		y: headerTop,
		width: PAGE_WIDTH,
		height: headerHeight,
		color: pdfRgb(invoicePdfColors.page),
	});
	page.drawRectangle({
		x: 0,
		y: headerTop,
		width: PAGE_WIDTH,
		height: invoicePdfSpacing.dividerThickness,
		color: borderColor,
	});

	drawText(INVOICE_TITLE, MARGIN, headerTop + 44, invoicePdfFontSizes.titleSize, helveticaBold, bodyColor);
	if (builder?.company_name) {
		drawText(
			builder.company_name,
			MARGIN,
			headerTop + 30,
			invoicePdfFontSizes.invoiceNumberSize,
			helvetica,
			mutedColor
		);
	}

	const rightX = PAGE_WIDTH - MARGIN;
	const bmText = "BuildMatch";
	const bmWidth = helveticaBold.widthOfTextAtSize(bmText, invoicePdfFontSizes.tableHeaderSize);
	drawText(bmText, rightX - bmWidth, headerTop + 44, invoicePdfFontSizes.tableHeaderSize, helveticaBold, mutedColor);

	const pvText = "Platform Verified";
	const pvWidth = helvetica.widthOfTextAtSize(pvText, invoicePdfFontSizes.descriptionSize);
	drawText(pvText, rightX - pvWidth, headerTop + 32, invoicePdfFontSizes.descriptionSize, helvetica, mutedColor);

	const refWidth = helvetica.widthOfTextAtSize(shortRef, invoicePdfFontSizes.dateLabelSize);
	drawText(shortRef, rightX - refWidth, headerTop + 18, invoicePdfFontSizes.dateLabelSize, helvetica, mutedColor);

	const dateWidth = helvetica.widthOfTextAtSize(formattedDate, invoicePdfFontSizes.dateLabelSize);
	drawText(
		formattedDate,
		rightX - dateWidth,
		headerTop + 8,
		invoicePdfFontSizes.dateLabelSize,
		helvetica,
		mutedColor
	);

	y = headerTop - 24;

	// ── 1. FROM (PAYER) ──
	drawSectionHeader("1. FROM (PAYER)");
	if (builder) {
		drawFieldPair("Company", builder.company_name || "—");
		drawFieldPair("Contact", builder.full_name || "—");
		drawFieldPair("ABN", builder.abn || "—");
		if (builder.company_address?.trim()) {
			drawFieldPair("Address", builder.company_address.trim());
		}
		drawFieldPair("Email", builder.email || "—");
		drawFieldPair("Phone", builder.phone || "—");
	} else {
		drawFieldPair("Company", "—");
		drawFieldPair("Contact", "—");
		drawFieldPair("ABN", "—");
	}
	y -= 8;

	// ── 2. TO (PAYEE) ──
	drawSectionHeader("2. TO (PAYEE)");
	if (subcontractor) {
		drawFieldPair(
			"Business Name",
			subcontractor.company_name || subcontractor.full_name || "—"
		);
		drawFieldPair("Contact", subcontractor.full_name || "—");
		drawFieldPair("ABN", subcontractor.abn || "—");
		if (subcontractor.address?.trim()) {
			drawFieldPair("Address", subcontractor.address.trim());
		}
		drawFieldPair("Email", subcontractor.email || "—");
		drawFieldPair("Phone", subcontractor.phone || "—");
	} else {
		drawFieldPair("Business Name", "—");
		drawFieldPair("Contact", "—");
		drawFieldPair("ABN", "—");
	}
	y -= 8;

	// ── 3. DESCRIPTION ──
	drawSectionHeader("3. DESCRIPTION");
	const descLine =
		description.length > 70 ? description.slice(0, 67) + "..." : description;

	if (lineItems && lineItems.length > 0) {
		// Column x positions for the rate schedule table
		const colDesc = MARGIN + 4;
		const colUnit = MARGIN + 220;
		const colRate = MARGIN + 285;
		const colQty  = MARGIN + 345;
		const colAmt  = MARGIN + contentWidth - 4;

		// Header row (reference: light grey bg, bold labels)
		page.drawRectangle({ x: MARGIN, y: y - 6, width: contentWidth, height: 18, color: tableHeaderBgColor });
		drawText("Description", colDesc, y, invoicePdfFontSizes.tableHeaderSize, helveticaBold, bodyColor);
		drawText("Unit",        colUnit, y, invoicePdfFontSizes.tableHeaderSize, helveticaBold, bodyColor);
		drawText("Rate",        colRate, y, invoicePdfFontSizes.tableHeaderSize, helveticaBold, bodyColor);
		drawText("Qty",         colQty,  y, invoicePdfFontSizes.tableHeaderSize, helveticaBold, bodyColor);
		const amtHdr = "Amount";
		drawText(amtHdr, colAmt - helveticaBold.widthOfTextAtSize(amtHdr, invoicePdfFontSizes.tableHeaderSize), y, invoicePdfFontSizes.tableHeaderSize, helveticaBold, bodyColor);
		y -= 20;

		// Item rows (reference: minimal; no alternating fill)
		lineItems.forEach((item) => {
			const maxDescChars = 32;
			const safeDesc = item.description.length > maxDescChars
				? item.description.slice(0, maxDescChars - 1) + "…"
				: item.description;
			drawText(safeDesc,                                           colDesc, y, invoicePdfFontSizes.tableCellSize, helvetica, bodyColor);
			drawText(item.unit ?? "—",                                   colUnit, y, invoicePdfFontSizes.tableCellSize, helvetica, bodyColor);
			const rateStr = formatCurrency(item.unitRate);
			drawText(rateStr,                                             colRate, y, invoicePdfFontSizes.tableCellSize, helvetica, bodyColor);
			drawText(String(item.quantity),                              colQty,  y, invoicePdfFontSizes.tableCellSize, helvetica, bodyColor);
			const amtStr = formatCurrency(item.lineTotal);
			drawText(amtStr, colAmt - helvetica.widthOfTextAtSize(amtStr, invoicePdfFontSizes.tableCellSize), y, invoicePdfFontSizes.tableCellSize, helvetica, bodyColor);
			y -= 20;
		});
		y -= 4;
	} else {
		drawFieldPair("Payment for", descLine);
	}
	y -= 8;

	// ── 4. AMOUNT ──
	drawSectionHeader("4. AMOUNT");
	const feeCents = Number(applicationFeeAmountCents ?? 0);
	const stripeFeeCents = Number(stripeFeeAmountCents ?? 0);
	const totalCents = Number(amount);
	const showItemised =
		(feeCents > 0 || stripeFeeCents > 0) && totalCents >= feeCents + stripeFeeCents;
	const tableX = MARGIN;
	const tableW = contentWidth;
	const rowH = 22;
	const labelX = tableX + 12;
	const valueX = tableX + tableW - 12;

	// Reference totals block: thin divider above, muted labels, body values, bold larger final line
	drawLine(y + 10, borderColor, invoicePdfSpacing.dividerThickness);
	y -= invoicePdfSpacing.totalsGap;

	if (showItemised) {
		const netToSubCents = totalCents - feeCents - stripeFeeCents;
		const netToSubDollars = netToSubCents / 100;
		const feeDollars = platformFeeCentsToDollars(feeCents);
		const stripeFeeDollars = stripeFeeCents / 100;
		const totalDollars = totalCents / 100;

		drawText(descLine, labelX, y, invoicePdfFontSizes.totalsLabelSize, helvetica, mutedColor);
		const workStr = formatCurrency(netToSubDollars);
		const workW = helvetica.widthOfTextAtSize(workStr, invoicePdfFontSizes.totalsValueSize);
		drawText(workStr, valueX - workW, y, invoicePdfFontSizes.totalsValueSize, helvetica, bodyColor);
		y -= invoicePdfSpacing.totalsGap + 4;

		if (feeCents > 0) {
			drawText(PLATFORM_FEE_LABEL, labelX, y, invoicePdfFontSizes.totalsLabelSize, helvetica, mutedColor);
			const feeStr = formatCurrency(feeDollars);
			const feeW = helvetica.widthOfTextAtSize(feeStr, invoicePdfFontSizes.totalsValueSize);
			drawText(feeStr, valueX - feeW, y, invoicePdfFontSizes.totalsValueSize, helvetica, bodyColor);
			y -= invoicePdfSpacing.totalsGap + 4;
		}

		if (stripeFeeCents > 0) {
			drawText("Stripe processing fee", labelX, y, invoicePdfFontSizes.totalsLabelSize, helvetica, mutedColor);
			const stripeStr = formatCurrency(stripeFeeDollars);
			const stripeW = helvetica.widthOfTextAtSize(stripeStr, invoicePdfFontSizes.totalsValueSize);
			drawText(stripeStr, valueX - stripeW, y, invoicePdfFontSizes.totalsValueSize, helvetica, bodyColor);
			y -= invoicePdfSpacing.totalsGap + 4;
		}

		drawLine(y + 10, borderColor, invoicePdfSpacing.dividerThickness);
		y -= invoicePdfSpacing.totalsGap;
		drawText("Total paid", labelX, y, invoicePdfFontSizes.totalDueSize, helveticaBold, bodyColor);
		const totalStr = formatCurrency(totalDollars);
		const totalW = helveticaBold.widthOfTextAtSize(totalStr, invoicePdfFontSizes.totalDueSize);
		drawText(totalStr, valueX - totalW, y, invoicePdfFontSizes.totalDueSize, helveticaBold, bodyColor);
	} else {
		const totalDollars = totalCents / 100;
		drawText("Amount paid", labelX, y, invoicePdfFontSizes.totalsLabelSize, helvetica, mutedColor);
		const totalStr = formatCurrency(totalDollars);
		const totalW = helveticaBold.widthOfTextAtSize(totalStr, invoicePdfFontSizes.totalDueSize);
		drawText(totalStr, valueX - totalW, y, invoicePdfFontSizes.totalDueSize, helveticaBold, bodyColor);
	}

	return doc.save();
}

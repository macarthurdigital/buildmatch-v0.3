/**
 * Server-only: generates a single-page payment invoice PDF (contract-style) with
 * builder and subcontractor business name and ABN. Styling matches contract-pdf.ts.
 * Used by ensure-stripe-invoice-in-depot on payment_intent.succeeded.
 */

import { PDFDocument, rgb, StandardFonts, type RGB, type PDFFont } from "pdf-lib";
import { formatCurrency, formatDate } from "./pdf-utils";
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
 * Styling aligned with generateContractPdf (emerald accent, section headers, field pairs).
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

	// Match contract-pdf colours
	const emerald = rgb(0.02, 0.73, 0.51);
	const darkColor = rgb(0.12, 0.16, 0.22);
	const grayColor = rgb(0.37, 0.42, 0.49);
	const lightGray = rgb(0.93, 0.94, 0.95);

	let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
	let y = PAGE_HEIGHT - MARGIN;

	function drawText(
		text: string,
		x: number,
		yPos: number,
		size: number,
		font: PDFFont = helvetica,
		color: RGB = darkColor
	) {
		const safe = text
			.replace(/[\r\n]+/g, " ")
			.replace(/[^\x20-\x7e\xa0-\xff]/gi, "");
		page.drawText(safe, { x, y: yPos, size, font, color });
	}

	function drawLine(yPos: number, color: RGB = lightGray, thickness = 0.75) {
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
			color: emerald,
		});
		drawText(title.toUpperCase(), MARGIN + 12, y, 10, helveticaBold, darkColor);
		y -= 20;
		drawLine(y, lightGray, 0.75);
		y -= 14;
	}

	function drawFieldPair(label: string, value: string) {
		drawText(label, MARGIN + 4, y, 8.5, helvetica, grayColor);
		const valueLines = wrapText(
			value,
			contentWidth - LABEL_WIDTH - 10,
			9,
			helvetica
		);
		for (let i = 0; i < valueLines.length; i++) {
			if (i > 0) y -= 13;
			drawText(valueLines[i], MARGIN + LABEL_WIDTH, y, 9, helvetica, darkColor);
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
		color: rgb(0.99, 0.99, 0.99),
	});
	page.drawRectangle({
		x: 0,
		y: headerTop,
		width: PAGE_WIDTH,
		height: 2.5,
		color: emerald,
	});

	if (builder?.company_name) {
		drawText(
			builder.company_name,
			MARGIN,
			headerTop + 30,
			14,
			helveticaBold,
			darkColor
		);
	} else {
		drawText("Invoice", MARGIN, headerTop + 30, 14, helveticaBold, darkColor);
	}

	const rightX = PAGE_WIDTH - MARGIN;
	const bmText = "BuildMatch";
	const bmWidth = helveticaBold.widthOfTextAtSize(bmText, 11);
	drawText(bmText, rightX - bmWidth, headerTop + 44, 11, helveticaBold, emerald);

	const pvText = "Platform Verified";
	const pvWidth = helvetica.widthOfTextAtSize(pvText, 7.5);
	drawText(pvText, rightX - pvWidth, headerTop + 32, 7.5, helvetica, grayColor);

	const refWidth = helvetica.widthOfTextAtSize(shortRef, 7);
	drawText(shortRef, rightX - refWidth, headerTop + 18, 7, helvetica, grayColor);

	const dateWidth = helvetica.widthOfTextAtSize(formattedDate, 6.5);
	drawText(
		formattedDate,
		rightX - dateWidth,
		headerTop + 8,
		6.5,
		helvetica,
		grayColor
	);

	y = headerTop - 24;

	// ── 1. FROM (PAYER) ──
	drawSectionHeader("1. FROM (PAYER)");
	if (builder) {
		drawFieldPair("Company", builder.company_name || "—");
		drawFieldPair("Contact", builder.full_name || "—");
		drawFieldPair("ABN", builder.abn || "—");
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

		// Header row
		page.drawRectangle({ x: MARGIN, y: y - 6, width: contentWidth, height: 18, color: rgb(0.93, 0.94, 0.95) });
		drawText("Description", colDesc, y, 8, helveticaBold, grayColor);
		drawText("Unit",        colUnit, y, 8, helveticaBold, grayColor);
		drawText("Rate",        colRate, y, 8, helveticaBold, grayColor);
		drawText("Qty",         colQty,  y, 8, helveticaBold, grayColor);
		const amtHdr = "Amount";
		drawText(amtHdr, colAmt - helveticaBold.widthOfTextAtSize(amtHdr, 8), y, 8, helveticaBold, grayColor);
		y -= 20;

		// Item rows (alternating background)
		lineItems.forEach((item, idx) => {
			const rowColor = idx % 2 === 0 ? rgb(0.97, 0.98, 0.99) : rgb(1, 1, 1);
			page.drawRectangle({ x: MARGIN, y: y - 6, width: contentWidth, height: 18, color: rowColor });

			// Truncate description to fit column width (~160pt)
			const maxDescChars = 32;
			const safeDesc = item.description.length > maxDescChars
				? item.description.slice(0, maxDescChars - 1) + "…"
				: item.description;
			drawText(safeDesc,                                           colDesc, y, 8, helvetica, darkColor);
			drawText(item.unit ?? "—",                                   colUnit, y, 8, helvetica, darkColor);
			const rateStr = formatCurrency(item.unitRate);
			drawText(rateStr,                                             colRate, y, 8, helvetica, darkColor);
			drawText(String(item.quantity),                              colQty,  y, 8, helvetica, darkColor);
			const amtStr = formatCurrency(item.lineTotal);
			drawText(amtStr, colAmt - helvetica.widthOfTextAtSize(amtStr, 8), y, 8, helvetica, darkColor);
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

	if (showItemised) {
		const netToSubCents = totalCents - feeCents - stripeFeeCents;
		const netToSubDollars = netToSubCents / 100;
		const feeDollars = platformFeeCentsToDollars(feeCents);
		const stripeFeeDollars = stripeFeeCents / 100;
		const totalDollars = totalCents / 100;

		// Payment to subcontractor (work)
		page.drawRectangle({
			x: tableX,
			y: y - 6,
			width: tableW,
			height: rowH,
			color: rgb(0.97, 0.98, 0.99),
		});
		drawText(descLine, labelX, y, 9, helvetica, darkColor);
		const workStr = formatCurrency(netToSubDollars);
		const workW = helvetica.widthOfTextAtSize(workStr, 9);
		drawText(workStr, valueX - workW, y, 9, helvetica, darkColor);
		y -= rowH;

		// BuildMatch platform fee
		if (feeCents > 0) {
			page.drawRectangle({
				x: tableX,
				y: y - 6,
				width: tableW,
				height: rowH,
				color: rgb(1, 1, 1),
			});
			drawText(PLATFORM_FEE_LABEL, labelX, y, 9, helvetica, darkColor);
			const feeStr = formatCurrency(feeDollars);
			const feeW = helvetica.widthOfTextAtSize(feeStr, 9);
			drawText(feeStr, valueX - feeW, y, 9, helvetica, darkColor);
			y -= rowH;
		}

		// Stripe processing fee
		if (stripeFeeCents > 0) {
			page.drawRectangle({
				x: tableX,
				y: y - 6,
				width: tableW,
				height: rowH,
				color: feeCents > 0 ? rgb(1, 1, 1) : rgb(0.97, 0.98, 0.99),
			});
			drawText("Stripe processing fee", labelX, y, 9, helvetica, darkColor);
			const stripeStr = formatCurrency(stripeFeeDollars);
			const stripeW = helvetica.widthOfTextAtSize(stripeStr, 9);
			drawText(stripeStr, valueX - stripeW, y, 9, helvetica, darkColor);
			y -= rowH;
		}

		// Total paid
		page.drawRectangle({
			x: tableX,
			y: y - 6,
			width: tableW,
			height: rowH,
			color: rgb(0.97, 0.98, 0.99),
		});
		drawText("Total paid", labelX, y, 10, helveticaBold, darkColor);
		const totalStr = formatCurrency(totalDollars);
		const totalW = helveticaBold.widthOfTextAtSize(totalStr, 10);
		drawText(totalStr, valueX - totalW, y, 10, helveticaBold, darkColor);
	} else {
		const totalDollars = totalCents / 100;
		page.drawRectangle({
			x: tableX,
			y: y - 6,
			width: tableW,
			height: rowH,
			color: rgb(0.97, 0.98, 0.99),
		});
		drawText("Amount paid", labelX, y, 10, helveticaBold, darkColor);
		const totalStr = formatCurrency(totalDollars);
		const totalW = helveticaBold.widthOfTextAtSize(totalStr, 10);
		drawText(totalStr, valueX - totalW, y, 10, helveticaBold, darkColor);
	}

	return doc.save();
}

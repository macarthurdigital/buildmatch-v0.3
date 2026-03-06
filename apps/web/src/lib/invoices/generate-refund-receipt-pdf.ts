/**
 * Server-only: generates a single-page refund receipt PDF (contract-style) with
 * builder and subcontractor business name and ABN. Styling matches payment invoice and contract-pdf.
 * Used by ensure-stripe-refund-in-depot after a refund is executed.
 */

import { PDFDocument, rgb, StandardFonts, type RGB, type PDFFont } from "pdf-lib";
import { formatCurrency, formatDate } from "./pdf-utils";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;
const LABEL_WIDTH = 130;
const contentWidth = PAGE_WIDTH - MARGIN * 2;

export interface RefundReceiptPdfParams {
	/** Refund amount in dollars */
	amountDollars: number;
	refundedAt: Date | string;
	/** Description of what was refunded e.g. "Milestone: Stage 1" or "Timesheet payment" */
	description: string;
	reason?: string | null;
	/** Payer (builder) – party who received the refund back */
	builder: ContractPdfBuilder | null;
	/** Payee (subcontractor) – party whose payment was refunded */
	subcontractor: ContractPdfSubcontractor | null;
	jobId?: string;
	/** Optional reference e.g. REF-{jobId slice}-{date} */
	refundReference?: string;
}

/**
 * Returns PDF bytes for a single A4 refund receipt with builder and subcontractor details.
 * Layout: Refund receipt / Credit note title, FROM (builder), TO (subcontractor), DESCRIPTION, AMOUNT.
 */
export async function generateRefundReceiptPdf(
	params: RefundReceiptPdfParams
): Promise<Uint8Array> {
	const {
		amountDollars,
		refundedAt,
		description,
		reason,
		builder,
		subcontractor,
		jobId,
		refundReference,
	} = params;

	const doc = await PDFDocument.create();
	const helvetica = await doc.embedFont(StandardFonts.Helvetica);
	const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);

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

	const shortRef =
		refundReference ??
		(jobId
			? `REF-${jobId.substring(0, 8).toUpperCase()}-${formatDate(refundedAt).replace(/\s/g, "")}`
			: `REF-${formatDate(refundedAt).replace(/\s/g, "")}`);
	const formattedDate = formatDate(refundedAt);

	// ── Header ──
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
		drawText(
			"Refund receipt",
			MARGIN,
			headerTop + 30,
			14,
			helveticaBold,
			darkColor
		);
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

	// ── 1. FROM (builder – refund recipient) ──
	drawSectionHeader("1. FROM (REFUND RECIPIENT)");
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

	// ── 2. TO (subcontractor – original payee) ──
	drawSectionHeader("2. TO (ORIGINAL PAYEE)");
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
	drawFieldPair("Refund for", descLine);
	if (reason) {
		drawFieldPair("Reason", reason);
	}
	y -= 8;

	// ── 4. AMOUNT ──
	drawSectionHeader("4. AMOUNT");
	const tableX = MARGIN;
	const tableW = contentWidth;
	const rowH = 22;
	const labelX = tableX + 12;
	const valueX = tableX + tableW - 12;

	page.drawRectangle({
		x: tableX,
		y: y - 6,
		width: tableW,
		height: rowH,
		color: rgb(0.97, 0.98, 0.99),
	});
	drawText("Refund amount", labelX, y, 10, helveticaBold, darkColor);
	const totalStr = formatCurrency(amountDollars);
	const totalW = helveticaBold.widthOfTextAtSize(totalStr, 10);
	drawText(totalStr, valueX - totalW, y, 10, helveticaBold, darkColor);

	return doc.save();
}

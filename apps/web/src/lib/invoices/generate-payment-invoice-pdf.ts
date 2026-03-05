/**
 * Server-only: generates a single-page payment invoice PDF (contract-style) with
 * builder and subcontractor business name and ABN. Used by ensure-stripe-invoice-in-depot
 * on payment_intent.succeeded.
 */

import { PDFDocument, rgb, StandardFonts, type RGB } from "pdf-lib";
import { A4_SIZE, formatCurrency, formatDate } from "./pdf-utils";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";

const MARGIN = 50;
const PAGE_WIDTH = A4_SIZE.width;
const PAGE_HEIGHT = A4_SIZE.height;

export interface PaymentInvoicePdfParams {
	/** Amount in cents */
	amount: number;
	paidAt: Date | string;
	description: string;
	stripePaymentIntentId: string;
	/** Platform fee in cents; when > 0 invoice shows itemised work + fee + total */
	applicationFeeAmountCents?: number;
	/** Payer (builder) */
	builder: ContractPdfBuilder | null;
	/** Payee (subcontractor) */
	subcontractor: ContractPdfSubcontractor | null;
	/** Optional: for invoice reference e.g. INV-ABC12345 */
	jobId?: string;
}

function drawFieldPair(
	page: ReturnType<PDFDocument["getPages"]>[0],
	x: number,
	y: number,
	label: string,
	value: string,
	font: { regular: Awaited<ReturnType<PDFDocument["embedFont"]>>; bold: Awaited<ReturnType<PDFDocument["embedFont"]>> },
	colors: { gray: RGB; dark: RGB }
) {
	page.drawText(label, {
		x,
		y,
		size: 9,
		font: font.regular,
		color: colors.gray,
	});
	page.drawText(value, {
		x,
		y: y - 12,
		size: 10,
		font: font.bold,
		color: colors.dark,
	});
}

/**
 * Returns PDF bytes for a single A4 payment invoice with builder and subcontractor details.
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
		builder,
		subcontractor,
		jobId,
	} = params;

	const doc = await PDFDocument.create();
	const helvetica = await doc.embedFont(StandardFonts.Helvetica);
	const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);
	const fonts = { regular: helvetica, bold: helveticaBold };

	const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
	const darkColor = rgb(0.12, 0.16, 0.22);
	const grayColor = rgb(0.37, 0.42, 0.49);
	const lightGray = rgb(0.85, 0.85, 0.85);
	const colors = { gray: grayColor, dark: darkColor };

	let y = PAGE_HEIGHT - MARGIN;

	// Title
	page.drawText("Invoice", {
		x: MARGIN,
		y,
		size: 24,
		font: helveticaBold,
		color: darkColor,
	});
	y -= 28;

	// Reference and date
	const shortRef = jobId
		? `INV-${jobId.substring(0, 8).toUpperCase()}`
		: `INV-${stripePaymentIntentId.substring(0, 12)}`;
	page.drawText(`Reference: ${shortRef}`, {
		x: MARGIN,
		y,
		size: 10,
		font: helvetica,
		color: grayColor,
	});
	page.drawText(`Date: ${formatDate(paidAt)}`, {
		x: PAGE_WIDTH - MARGIN - 120,
		y,
		size: 10,
		font: helvetica,
		color: grayColor,
	});
	y -= 24;

	// 1. FROM (Builder / Payer)
	page.drawText("1. FROM (Payer)", {
		x: MARGIN,
		y,
		size: 11,
		font: helveticaBold,
		color: darkColor,
	});
	y -= 18;

	if (builder) {
		drawFieldPair(
			page,
			MARGIN,
			y,
			"Company",
			builder.company_name || "—",
			fonts,
			colors
		);
		y -= 20;
		drawFieldPair(
			page,
			MARGIN,
			y,
			"Contact",
			builder.full_name || "—",
			fonts,
			colors
		);
		y -= 20;
		drawFieldPair(page, MARGIN, y, "ABN", builder.abn || "—", fonts, colors);
		y -= 20;
		drawFieldPair(
			page,
			MARGIN,
			y,
			"Email",
			builder.email || "—",
			fonts,
			colors
		);
		y -= 20;
		drawFieldPair(
			page,
			MARGIN,
			y,
			"Phone",
			builder.phone || "—",
			fonts,
			colors
		);
		y -= 24;
	} else {
		y -= 8;
	}

	// 2. TO (Subcontractor / Payee)
	page.drawText("2. TO (Payee)", {
		x: MARGIN,
		y,
		size: 11,
		font: helveticaBold,
		color: darkColor,
	});
	y -= 18;

	if (subcontractor) {
		drawFieldPair(
			page,
			MARGIN,
			y,
			"Business Name",
			subcontractor.company_name || subcontractor.full_name || "—",
			fonts,
			colors
		);
		y -= 20;
		drawFieldPair(
			page,
			MARGIN,
			y,
			"Contact",
			subcontractor.full_name || "—",
			fonts,
			colors
		);
		y -= 20;
		drawFieldPair(
			page,
			MARGIN,
			y,
			"ABN",
			subcontractor.abn || "—",
			fonts,
			colors
		);
		y -= 20;
		drawFieldPair(
			page,
			MARGIN,
			y,
			"Email",
			subcontractor.email || "—",
			fonts,
			colors
		);
		y -= 20;
		drawFieldPair(
			page,
			MARGIN,
			y,
			"Phone",
			subcontractor.phone || "—",
			fonts,
			colors
		);
		y -= 28;
	} else {
		y -= 8;
	}

	// Description
	page.drawText("Description", {
		x: MARGIN,
		y,
		size: 10,
		font: helvetica,
		color: grayColor,
	});
	y -= 14;
	const descLine =
		description.length > 70 ? description.slice(0, 67) + "..." : description;
	page.drawText(descLine, {
		x: MARGIN,
		y,
		size: 11,
		font: helvetica,
		color: darkColor,
	});
	y -= 32;

	// Amount section (itemised when fee present, else single line)
	const feeCents = Number(applicationFeeAmountCents ?? 0);
	const totalCents = Number(amount);
	const showItemised = feeCents > 0 && totalCents >= feeCents;
	const amountRightX = PAGE_WIDTH - MARGIN - 120;

	page.drawLine({
		start: { x: MARGIN, y: y + 10 },
		end: { x: PAGE_WIDTH - MARGIN, y: y + 10 },
		thickness: 1,
		color: lightGray,
	});
	y -= 22;

	if (showItemised) {
		const workCents = totalCents - feeCents;
		const workDollars = workCents / 100;
		const feeDollars = feeCents / 100;
		const totalDollars = totalCents / 100;

		page.drawText(descLine, {
			x: MARGIN,
			y,
			size: 11,
			font: helvetica,
			color: darkColor,
		});
		page.drawText(formatCurrency(workDollars), {
			x: amountRightX,
			y,
			size: 11,
			font: helvetica,
			color: darkColor,
		});
		y -= 20;

		page.drawText("BuildMatch platform fee", {
			x: MARGIN,
			y,
			size: 11,
			font: helvetica,
			color: darkColor,
		});
		page.drawText(formatCurrency(feeDollars), {
			x: amountRightX,
			y,
			size: 11,
			font: helvetica,
			color: darkColor,
		});
		y -= 22;

		page.drawLine({
			start: { x: MARGIN, y: y + 10 },
			end: { x: PAGE_WIDTH - MARGIN, y: y + 10 },
			thickness: 1,
			color: lightGray,
		});
		y -= 22;

		page.drawText("Total paid", {
			x: MARGIN,
			y,
			size: 11,
			font: helvetica,
			color: grayColor,
		});
		page.drawText(formatCurrency(totalDollars), {
			x: amountRightX,
			y,
			size: 16,
			font: helveticaBold,
			color: darkColor,
		});
	} else {
		const totalDollars = totalCents / 100;
		page.drawText("Amount paid", {
			x: MARGIN,
			y,
			size: 11,
			font: helvetica,
			color: grayColor,
		});
		page.drawText(formatCurrency(totalDollars), {
			x: amountRightX,
			y,
			size: 16,
			font: helveticaBold,
			color: darkColor,
		});
	}

	return doc.save();
}

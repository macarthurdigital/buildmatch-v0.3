/**
 * Builds a single PDF containing a timesheet summary (for a date range) and
 * appended receipt/photo/invoice files. Pure function: no Supabase or storage.
 * Used by internal job and external job timesheet export API routes.
 */

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import {
	A4_SIZE,
	formatCurrency,
	formatDate,
	appendFileToPdfDocument,
} from "@/lib/invoices/pdf-utils";
import type {
	BuildTimesheetExportPdfParams,
	TimesheetExportLog,
} from "./types";

const MARGIN = 50;
const ROW_HEIGHT = 22;
const TABLE_TOP = A4_SIZE.height - 120;
const PAGE_BOTTOM = 60;

function parseWorkerDetails(log: TimesheetExportLog): { rate: number; hours: number }[] | null {
	const raw = log.worker_details;
	if (!Array.isArray(raw) || raw.length === 0) return null;
	const details = raw
		.map((w) => ({
			rate: Number(w?.rate ?? 0),
			hours: Number(w?.hours ?? 0),
		}))
		.filter((w) => Number.isFinite(w.rate) && Number.isFinite(w.hours) && w.hours > 0);
	return details.length > 0 ? details : null;
}

function getLogHours(log: TimesheetExportLog): number {
	const details = parseWorkerDetails(log);
	if (details) return details.reduce((s, w) => s + w.hours, 0);
	return Number(log.hours_worked) || 0;
}

function getLogAmount(log: TimesheetExportLog): number {
	if (log.total_amount != null && Number.isFinite(log.total_amount))
		return log.total_amount;
	const details = parseWorkerDetails(log);
	if (details)
		return details.reduce((s, w) => s + w.rate * w.hours, 0);
	return getLogHours(log) * 0; // unknown rate
}

/**
 * Builds the timesheet export PDF and returns the document bytes.
 */
export async function buildTimesheetExportPdf(
	params: BuildTimesheetExportPdfParams
): Promise<Uint8Array> {
	const { title, subtitle, timeLogs, attachmentUrls } = params;

	const doc = await PDFDocument.create();
	const helvetica = await doc.embedFont(StandardFonts.Helvetica);
	const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);

	let currentPage = doc.addPage([A4_SIZE.width, A4_SIZE.height]);
	const { width, height } = currentPage.getSize();
	let y = height - MARGIN;

	// Title
	currentPage.drawText(title, {
		x: MARGIN,
		y,
		size: 18,
		font: helveticaBold,
		color: rgb(0.1, 0.1, 0.1),
	});
	y -= 24;

	if (subtitle) {
		currentPage.drawText(subtitle, {
			x: MARGIN,
			y,
			size: 12,
			font: helvetica,
			color: rgb(0.4, 0.4, 0.4),
		});
		y -= 20;
	}

	currentPage.drawText(`Generated: ${formatDate(new Date())}`, {
		x: MARGIN,
		y,
		size: 10,
		font: helvetica,
		color: rgb(0.5, 0.5, 0.5),
	});
	y -= 28;

	// Table header
	const tableTop = Math.min(y, TABLE_TOP);
	y = tableTop;

	currentPage.drawRectangle({
		x: MARGIN,
		y: y - 20,
		width: width - 2 * MARGIN,
		height: 24,
		color: rgb(0.95, 0.95, 0.95),
	});
	currentPage.drawText("Date", {
		x: MARGIN + 6,
		y: y - 16,
		size: 10,
		font: helveticaBold,
		color: rgb(0.3, 0.3, 0.3),
	});
	currentPage.drawText("Description", {
		x: MARGIN + 90,
		y: y - 16,
		size: 10,
		font: helveticaBold,
		color: rgb(0.3, 0.3, 0.3),
	});
	currentPage.drawText("Hours", {
		x: width - MARGIN - 100,
		y: y - 16,
		size: 10,
		font: helveticaBold,
		color: rgb(0.3, 0.3, 0.3),
	});
	currentPage.drawText("Amount", {
		x: width - MARGIN - 55,
		y: y - 16,
		size: 10,
		font: helveticaBold,
		color: rgb(0.3, 0.3, 0.3),
	});
	y -= ROW_HEIGHT;

	let totalHours = 0;
	let totalAmount = 0;

	for (const log of timeLogs) {
		const hours = getLogHours(log);
		const amount = getLogAmount(log);
		totalHours += hours;
		totalAmount += amount;

		if (y < PAGE_BOTTOM + ROW_HEIGHT) {
			currentPage = doc.addPage([A4_SIZE.width, A4_SIZE.height]);
			y = currentPage.getSize().height - MARGIN;
		}

		const dateStr = formatDate(log.work_date);
		const desc = (log.description ?? "—").slice(0, 40);
		currentPage.drawText(dateStr, {
			x: MARGIN + 4,
			y,
			size: 9,
			font: helvetica,
			color: rgb(0.2, 0.2, 0.2),
		});
		currentPage.drawText(desc, {
			x: MARGIN + 90,
			y,
			size: 9,
			font: helvetica,
			color: rgb(0.2, 0.2, 0.2),
		});
		currentPage.drawText(hours.toFixed(1), {
			x: width - MARGIN - 100,
			y,
			size: 9,
			font: helvetica,
			color: rgb(0.2, 0.2, 0.2),
		});
		currentPage.drawText(formatCurrency(amount), {
			x: width - MARGIN - 55,
			y,
			size: 9,
			font: helvetica,
			color: rgb(0.2, 0.2, 0.2),
		});
		y -= ROW_HEIGHT;
	}

	// Totals
	y -= 8;
	currentPage.drawLine({
		start: { x: MARGIN, y: y + 4 },
		end: { x: width - MARGIN, y: y + 4 },
		thickness: 1,
		color: rgb(0.85, 0.85, 0.85),
	});
	y -= 18;
	currentPage.drawText("Total hours", {
		x: width - MARGIN - 160,
		y,
		size: 10,
		font: helvetica,
		color: rgb(0.4, 0.4, 0.4),
	});
	currentPage.drawText(totalHours.toFixed(1), {
		x: width - MARGIN - 100,
		y,
		size: 10,
		font: helveticaBold,
		color: rgb(0.2, 0.2, 0.2),
	});
	y -= 16;
	currentPage.drawText("Total amount", {
		x: width - MARGIN - 160,
		y,
		size: 10,
		font: helvetica,
		color: rgb(0.4, 0.4, 0.4),
	});
	currentPage.drawText(formatCurrency(totalAmount), {
		x: width - MARGIN - 55,
		y,
		size: 10,
		font: helveticaBold,
		color: rgb(0.2, 0.2, 0.2),
	});

	// Supporting docs note if we have attachments
	if (attachmentUrls.length > 0) {
		currentPage.drawText("Supporting receipts and documents attached.", {
			x: MARGIN,
			y: PAGE_BOTTOM,
			size: 9,
			font: helvetica,
			color: rgb(0.5, 0.5, 0.5),
		});
	}

	// Append attachment files (order: per-log timesheet then receipts)
	for (const { url } of attachmentUrls) {
		await appendFileToPdfDocument(doc, url);
	}

	return doc.save();
}

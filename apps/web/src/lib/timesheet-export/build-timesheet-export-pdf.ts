/**
 * Builds a PDF containing a timesheet summary (via @react-pdf/renderer) and
 * appended receipt/photo/invoice files (via pdf-lib).
 * Used by internal job and external job timesheet export API routes.
 * Runs server-side only (Node.js).
 */

import { renderToBuffer } from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import type React from "react";
import { createElement } from "react";
import { appendFileToPdfDocument } from "@/lib/invoices/pdf-utils";
import { TimesheetExportPDF } from "./TimesheetExportPDF";
import type { BuildTimesheetExportPdfParams } from "./types";

/**
 * Builds the timesheet export PDF and returns the document bytes.
 */
export async function buildTimesheetExportPdf(
	params: BuildTimesheetExportPdfParams,
): Promise<Uint8Array> {
	const { attachmentUrls } = params;

	// 1. Render timesheet summary with React PDF (Node.js renderToBuffer)
	const summaryPdfBuffer = await renderToBuffer(
		createElement(TimesheetExportPDF, params) as React.ReactElement,
	);

	// 2. Load into pdf-lib and append attachments
	const doc = await PDFDocument.load(summaryPdfBuffer);

	for (const { url } of attachmentUrls) {
		await appendFileToPdfDocument(doc, url);
	}

	return new Uint8Array(await doc.save());
}

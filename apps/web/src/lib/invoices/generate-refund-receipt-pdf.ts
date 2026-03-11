/**
 * Server-only: generates a single-page refund receipt PDF with
 * builder and subcontractor business name and ABN. Built with @react-pdf/renderer.
 * Used by ensure-stripe-refund-in-depot after a refund is executed.
 */

import { renderToBuffer } from "@react-pdf/renderer";
import type React from "react";
import { createElement } from "react";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";
import { RefundReceiptPDF } from "./RefundReceiptPDF";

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
 */
export async function generateRefundReceiptPdf(
	params: RefundReceiptPdfParams,
): Promise<Uint8Array> {
	const buffer = await renderToBuffer(
		createElement(RefundReceiptPDF, params) as React.ReactElement,
	);
	return new Uint8Array(buffer);
}

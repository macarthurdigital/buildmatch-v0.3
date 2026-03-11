/**
 * Server-only: generates a single-page payment invoice PDF with
 * builder and subcontractor business name and ABN. Built with @react-pdf/renderer.
 * Used by ensure-stripe-invoice-in-depot on payment_intent.succeeded.
 */

import { renderToBuffer } from "@react-pdf/renderer";
import type React from "react";
import { createElement } from "react";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";
import type { PaymentInvoiceLineItem } from "./PaymentInvoicePDF";
import { PaymentInvoicePDF } from "./PaymentInvoicePDF";

/** A single line item from a rate schedule or cost-plus bid. Re-exported for depot. */
export type InvoiceLineItem = PaymentInvoiceLineItem;

export interface PaymentInvoicePdfParams {
	/** Amount in cents */
	amount: number;
	paidAt: Date | string;
	description: string;
	stripePaymentIntentId: string;
	/** Platform fee in cents; when > 0 invoice shows itemised work + fee + total */
	applicationFeeAmountCents?: number;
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
 */
export async function generatePaymentInvoicePdf(
	params: PaymentInvoicePdfParams,
): Promise<Uint8Array> {
	const buffer = await renderToBuffer(
		createElement(PaymentInvoicePDF, params) as React.ReactElement,
	);
	return new Uint8Array(buffer);
}

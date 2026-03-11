/**
 * Generates external invoice PDF using @react-pdf/renderer.
 * Client-safe: runs in browser. Returns Uint8Array for download.
 */

import { pdf } from "@react-pdf/renderer";
import type React from "react";
import { createElement } from "react";
import type {
	ExternalInvoiceLineItem,
	ExternalInvoicePDFProps,
} from "./ExternalInvoicePDF";
import { ExternalInvoicePDF } from "./ExternalInvoicePDF";

export type { ExternalInvoiceLineItem };
export type GenerateExternalInvoicePdfParams = ExternalInvoicePDFProps;

export async function generateExternalInvoicePdf(
	params: GenerateExternalInvoicePdfParams,
): Promise<Uint8Array> {
	const blob = await pdf(
		createElement(ExternalInvoicePDF, params) as React.ReactElement,
	).toBlob();
	const buf = await blob.arrayBuffer();
	return new Uint8Array(buf);
}

/** Triggers a browser file download for the given bytes */
export function downloadBytesAsPdf(bytes: Uint8Array, filename: string): void {
	const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
}

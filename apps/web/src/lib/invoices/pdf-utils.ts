/**
 * Shared PDF layout helpers for invoice/receipt generation.
 * Used by Stripe receipt PDF, client invoice merge, and timesheet export.
 */

import { PDFDocument } from "pdf-lib";

export const A4_SIZE = { width: 595, height: 842 } as const;

export function formatCurrency(amount: number): string {
  return `$${amount.toLocaleString("en-AU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

/** Sanitize text for PDF rendering (strip non-printable chars). */
export function sanitizeText(text: string): string {
  return text.replace(/[^\x20-\x7e]/g, " ").trim();
}

/**
 * Fetches a file from the given URL and appends it to the PDF document.
 * PDFs: copies all pages. Images (jpg/png/webp): embeds on a new A4 page.
 * Skips unsupported types or failed fetches (no throw).
 */
export async function appendFileToPdfDocument(
  doc: PDFDocument,
  fileUrl: string
): Promise<void> {
  try {
    const response = await fetch(fileUrl);
    if (!response.ok) return;
    const contentType = response.headers.get("content-type") ?? "";
    const fileBytes = await response.arrayBuffer();
    if (
      contentType.includes("pdf") ||
      fileUrl.toLowerCase().endsWith(".pdf")
    ) {
      const pdf = await PDFDocument.load(fileBytes);
      const pages = await doc.copyPages(pdf, pdf.getPageIndices());
      for (const page of pages) doc.addPage(page);
    } else if (
      contentType.includes("image") ||
      /\.(jpg|jpeg|png|webp)$/i.test(fileUrl)
    ) {
      const page = doc.addPage([A4_SIZE.width, A4_SIZE.height]);
      const pw = A4_SIZE.width;
      const ph = A4_SIZE.height;
      const image = contentType.includes("png")
        ? await doc.embedPng(fileBytes)
        : await doc.embedJpg(fileBytes);
      const scale = Math.min(
        (pw - 40) / image.width,
        (ph - 40) / image.height
      );
      page.drawImage(image, {
        x: (pw - image.width * scale) / 2,
        y: (ph - image.height * scale) / 2,
        width: image.width * scale,
        height: image.height * scale,
      });
    }
  } catch {
    // skip failed or unsupported attachments
  }
}

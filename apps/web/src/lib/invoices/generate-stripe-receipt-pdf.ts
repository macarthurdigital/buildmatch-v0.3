/**
 * Generates a single-page payment receipt PDF for a Stripe payment (milestone or hourly).
 * Superseded for the webhook flow by generate-payment-invoice-pdf.ts (invoice with builder/subcontractor details).
 * Kept for reference; no longer called from ensure-stripe-invoice-in-depot.
 *
 * @deprecated Use generate-payment-invoice-pdf for payment invoices. This legacy receipt is not
 * imported anywhere; migrate to React PDF (e.g. StripeReceiptPDF) if needed for consistency.
 */

import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { PLATFORM_FEE_LABEL, type PlatformFeeCents } from "@/lib/platform-fees";
import { A4_SIZE, formatCurrency, formatDate } from "./pdf-utils";

export interface StripeReceiptPayload {
  amount: number;
  paidAt: Date | string;
  description?: string;
  stripePaymentIntentId: string;
  /** Platform fee in cents; when present and > 0, receipt shows itemised work + fee + total */
  applicationFeeAmountCents?: PlatformFeeCents;
}

/**
 * Returns PDF bytes for a single A4 payment receipt.
 */
export async function generateStripeReceiptPdf(
  payload: StripeReceiptPayload
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const page = doc.addPage([A4_SIZE.width, A4_SIZE.height]);
  const { width, height } = page.getSize();
  let y = height - 50;

  // Title
  page.drawText("Payment receipt", {
    x: 50,
    y,
    size: 24,
    font: helveticaBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 35;

  // Payment ID (short reference)
  page.drawText(`Payment ID: ${payload.stripePaymentIntentId}`, {
    x: 50,
    y,
    size: 10,
    font: helvetica,
    color: rgb(0.45, 0.45, 0.45),
  });
  y -= 22;

  // Date
  page.drawText("Date", {
    x: 50,
    y,
    size: 10,
    font: helvetica,
    color: rgb(0.4, 0.4, 0.4),
  });
  page.drawText(formatDate(payload.paidAt), {
    x: 50,
    y: y - 14,
    size: 12,
    font: helveticaBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 35;

  // Description (milestone title or "Timesheet payment" / "Milestone payment")
  const description = payload.description ?? "Payment received";
  page.drawText("Description", {
    x: 50,
    y,
    size: 10,
    font: helvetica,
    color: rgb(0.4, 0.4, 0.4),
  });
  const descLines = description.length > 60 ? description.slice(0, 57) + "..." : description;
  page.drawText(descLines, {
    x: 50,
    y: y - 14,
    size: 12,
    font: helvetica,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 45;

  // Amount section (itemised when fee present, else single line)
  const feeCents = Number(payload.applicationFeeAmountCents ?? 0);
  const totalCents = Number(payload.amount);
  const showItemised = feeCents > 0 && totalCents >= feeCents;

  page.drawLine({
    start: { x: 50, y: y + 10 },
    end: { x: width - 50, y: y + 10 },
    thickness: 1,
    color: rgb(0.85, 0.85, 0.85),
  });
  y -= 22;

  const amountRightX = width - 150;

  if (showItemised) {
    const workCents = totalCents - feeCents;
    const workDollars = workCents / 100;
    const feeDollars = feeCents / 100;
    const totalDollars = totalCents / 100;

    // Line 1: work (description)
    page.drawText(descLines, {
      x: 50,
      y,
      size: 11,
      font: helvetica,
      color: rgb(0.2, 0.2, 0.2),
    });
    page.drawText(formatCurrency(workDollars), {
      x: amountRightX,
      y,
      size: 11,
      font: helvetica,
      color: rgb(0.2, 0.2, 0.2),
    });
    y -= 20;

    // Line 2: BuildMatch platform fee
    page.drawText(PLATFORM_FEE_LABEL, {
      x: 50,
      y,
      size: 11,
      font: helvetica,
      color: rgb(0.2, 0.2, 0.2),
    });
    page.drawText(formatCurrency(feeDollars), {
      x: amountRightX,
      y,
      size: 11,
      font: helvetica,
      color: rgb(0.2, 0.2, 0.2),
    });
    y -= 22;

    // Divider above total
    page.drawLine({
      start: { x: 50, y: y + 10 },
      end: { x: width - 50, y: y + 10 },
      thickness: 1,
      color: rgb(0.85, 0.85, 0.85),
    });
    y -= 22;

    // Total paid
    page.drawText("Total paid", {
      x: 50,
      y,
      size: 11,
      font: helvetica,
      color: rgb(0.4, 0.4, 0.4),
    });
    page.drawText(formatCurrency(totalDollars), {
      x: amountRightX,
      y,
      size: 16,
      font: helveticaBold,
      color: rgb(0.1, 0.1, 0.1),
    });
  } else {
    const totalDollars = totalCents / 100;
    page.drawText("Amount paid", {
      x: 50,
      y,
      size: 11,
      font: helvetica,
      color: rgb(0.4, 0.4, 0.4),
    });
    page.drawText(formatCurrency(totalDollars), {
      x: amountRightX,
      y,
      size: 16,
      font: helveticaBold,
      color: rgb(0.1, 0.1, 0.1),
    });
  }

  return doc.save();
}

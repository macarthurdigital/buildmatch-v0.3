/**
 * Shared invoice template constants for consistent layout and labels
 * across client invoice (HTML + PDF), external invoice (HTML), and payment/milestone PDF.
 */

/** Title shown on all invoices (Australian tax invoice) */
export const INVOICE_TITLE = "Tax Invoice";

/** Title for external/timesheet invoices (renders as "INVOICE") */
export const EXTERNAL_INVOICE_TITLE = "Invoice";

/** Section labels */
export const BILL_TO_LABEL = "Bill To";
export const SUBTOTAL_LABEL = "Subtotal";
export const TOTAL_MARGIN_LABEL = "Total Margin";
export const GST_LABEL = "GST (10%)";
export const TOTAL_DUE_LABEL = "Total Due (inc. GST)";
export const TOTAL_INC_GST_LABEL = "Total (inc. GST)";
export const TOTAL_DUE_NO_GST_LABEL = "Total Due";
export const NOTES_LABEL = "Notes";
export const PAYMENT_DETAILS_LABEL = "Payment Details";
export const DATE_LABEL = "Date";
export const DUE_DATE_LABEL = "Due Date";
export const REFERENCE_LABEL = "Reference";

/** PDF layout constants (match pdf-utils A4 and generate-payment-invoice-pdf) */
export const PDF_MARGIN = 50;
export const PDF_TITLE_SIZE = 28;
export const PDF_SUBTITLE_SIZE = 14;
export const PDF_SECTION_LABEL_SIZE = 10;
export const PDF_BODY_SIZE = 10;
export const PDF_SECTION_SPACING = 24;

/** Re-export reference spec for exact PDF styling (used by invoice-pdf-styles and pdf-lib generators) */
export {
	hexToRgb,
	invoicePdfColors,
	invoicePdfFontSizes,
	invoicePdfSpacing,
} from "./invoice-pdf-styles";

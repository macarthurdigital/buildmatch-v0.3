/**
 * Single source of truth for invoice PDF styling (reference spec).
 * Used by HTML invoice pages, pdfExport, and pdf-lib generators so all invoices match exactly.
 */

/** Colours matching reference: white page, dark text, light grey labels, light borders, subtle table header */
export const invoicePdfColors = {
	page: "#ffffff",
	/** Primary text (title, values) - reference #333333 */
	title: "#333333",
	/** Body / table content */
	body: "#333333",
	/** Labels (Date, Subtotal, etc.) - reference #999999 */
	muted: "#999999",
	/** Dividers and borders - reference #E0E0E0 */
	border: "#e0e0e0",
	/** Table header background - reference #F8F8F8 */
	tableHeaderBg: "#f8f8f8",
	/** Totals block divider above Total - reference #B0B0B0 */
	totalsTotalDivider: "#b0b0b0",
} as const;

/** Font sizes (px for HTML/CSS; use same number as pt in pdf-lib) - reference image spec */
export const invoicePdfFontSizes = {
	/** Main "INVOICE" title - reference 24px */
	titleSize: 10,
	/** Invoice number below title - reference 16px */
	invoiceNumberSize: 10,
	/** Description / job line - reference 14px */
	descriptionSize: 10,
	/** Date/Due date label - reference 10px */
	dateLabelSize: 10,
	/** Date value - reference 16px */
	dateValueSize: 10,
	/** Table header row - reference 14px */
	tableHeaderSize: 10,
	/** Table body cells - reference 14px */
	tableCellSize: 10,
	/** Totals block labels (Subtotal, GST) - reference 14px */
	totalsLabelSize: 10,
	/** Totals block values - reference 14px */
	totalsValueSize: 10,
	/** Final "Total (inc. GST)" label - reference 18px */
	totalDueSize: 10,
	/** Final total amount - reference 20px */
	totalDueValueSize: 10,
} as const;

/** Spacing (px for HTML; approximate in pdf-lib with same proportions) - reference image */
export const invoicePdfSpacing = {
	/** Gap between title, invoice number, description - reference 4-6px */
	headerGap: 6,
	/** Vertical gap between sections (header → table → totals) - reference ~24px */
	sectionGap: 24,
	/** Table row height */
	tableRowHeight: 24,
	/** Table header padding - reference ~12px */
	tableHeaderPadding: 12,
	/** Gap between totals rows - reference 4-6px */
	totalsGap: 6,
	/** Totals block width (px) – reference ~256px */
	totalsBlockWidth: 256,
	/** Divider thickness */
	dividerThickness: 1,
	/** Gap from table to totals - reference 20-30px */
	tableToTotalsGap: 24,
	/** Margin above/below totals divider - reference 6-8px */
	totalsDividerMargin: 10,
} as const;

/** For pdf-lib: convert hex to rgb 0–1 */
export function hexToRgb(hex: string): { r: number; g: number; b: number } {
	const n = hex.replace("#", "");
	const r = Number.parseInt(n.slice(0, 2), 16) / 255;
	const g = Number.parseInt(n.slice(2, 4), 16) / 255;
	const b = Number.parseInt(n.slice(4, 6), 16) / 255;
	return { r, g, b };
}

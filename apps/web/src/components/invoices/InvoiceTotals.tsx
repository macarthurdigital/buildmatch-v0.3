"use client";

import {
	SUBTOTAL_LABEL,
	TOTAL_MARGIN_LABEL,
	GST_LABEL,
	TOTAL_DUE_LABEL,
	TOTAL_INC_GST_LABEL,
	TOTAL_DUE_NO_GST_LABEL,
} from "@/lib/invoices/invoice-template";
import { invoicePdfExportStyles } from "@/lib/pdfExport";
import { invoicePdfColors, invoicePdfSpacing } from "@/lib/invoices/invoice-pdf-styles";

export interface InvoiceTotalsProps {
	/** Subtotal (ex GST) */
	subtotal: number;
	/** Total margin (client invoice only; omit for external) */
	marginAmount?: number;
	/** GST amount when applicable */
	gstAmount?: number;
	/** Final total (inc GST when gstAmount > 0) */
	total: number;
	/** Whether GST is included (affects total label) */
	gstIncluded?: boolean;
	/** Use "Total (inc. GST)" style for external invoice when no margin */
	showMargin?: boolean;
	/** Apply reference PDF styling (muted labels, bold final line, thin top border, fixed width) */
	useReferenceStyles?: boolean;
	/** When true, always show the GST row (e.g. $0.00) so preview matches PDF layout */
	alwaysShowGst?: boolean;
}

function formatAud(value: number): string {
	return `$${Number(value).toLocaleString("en-AU", { minimumFractionDigits: 2 })}`;
}

/**
 * Shared totals block for invoice pages (client + external).
 * Same structure and labels as per invoice-template for consistency.
 */
export function InvoiceTotals({
	subtotal,
	marginAmount = 0,
	gstAmount = 0,
	total,
	gstIncluded = false,
	showMargin = true,
	useReferenceStyles = false,
	alwaysShowGst = false,
}: InvoiceTotalsProps) {
	const showGst = (gstIncluded && gstAmount > 0) || alwaysShowGst;
	const hasGst = gstIncluded && gstAmount > 0;
	const totalLabel = hasGst
		? showMargin
			? TOTAL_DUE_LABEL
			: TOTAL_INC_GST_LABEL
		: TOTAL_DUE_NO_GST_LABEL;

	const rowGap = useReferenceStyles ? { marginBottom: invoicePdfSpacing.totalsGap } : undefined;
	const wrapperStyle = useReferenceStyles
		? { width: invoicePdfSpacing.totalsBlockWidth, marginLeft: "auto" as const }
		: undefined;

	return (
		<div className="flex justify-end">
			<div
				className={useReferenceStyles ? "" : "w-full max-w-xs space-y-2"}
				style={wrapperStyle}
			>
				<div className="flex justify-between py-2" style={rowGap}>
					<span style={useReferenceStyles ? invoicePdfExportStyles.totalsLabel : undefined} className={!useReferenceStyles ? "text-muted-foreground" : ""}>
						{SUBTOTAL_LABEL}
					</span>
					<span style={useReferenceStyles ? invoicePdfExportStyles.totalsValue : undefined}>
						{formatAud(subtotal)}
					</span>
				</div>
				{showMargin && marginAmount !== undefined && marginAmount > 0 && (
					<div className="flex justify-between py-2" style={rowGap}>
						<span style={useReferenceStyles ? invoicePdfExportStyles.totalsLabel : undefined} className={!useReferenceStyles ? "text-muted-foreground" : ""}>
							{TOTAL_MARGIN_LABEL}
						</span>
						<span style={useReferenceStyles ? invoicePdfExportStyles.totalsValue : undefined}>
							{formatAud(marginAmount)}
						</span>
					</div>
				)}
				{showGst && (
					<div className="flex justify-between py-2" style={rowGap}>
						<span style={useReferenceStyles ? invoicePdfExportStyles.totalsLabel : undefined} className={!useReferenceStyles ? "text-muted-foreground" : ""}>
							{GST_LABEL}
						</span>
						<span style={useReferenceStyles ? invoicePdfExportStyles.totalsValue : undefined}>
							{formatAud(gstAmount)}
						</span>
					</div>
				)}
				<div
					className={`flex justify-between py-3 ${!useReferenceStyles ? "border-t-2 border-foreground font-bold text-lg" : ""}`}
					style={
						useReferenceStyles
							? {
									borderTop: `${invoicePdfSpacing.dividerThickness}px solid ${invoicePdfColors.totalsTotalDivider}`,
									paddingTop: invoicePdfSpacing.totalsDividerMargin,
									marginTop: invoicePdfSpacing.totalsDividerMargin,
								}
							: undefined
					}
				>
					<span
						style={
							useReferenceStyles
								? {
										color: invoicePdfExportStyles.totalDueLabel.color,
										fontSize: invoicePdfExportStyles.totalDueLabel.fontSize,
										fontWeight: 700,
									}
								: undefined
						}
					>
						{totalLabel}
					</span>
					<span
						style={
							useReferenceStyles
								? {
										color: invoicePdfExportStyles.totalDueValue.color,
										fontSize: invoicePdfExportStyles.totalDueValue.fontSize,
										fontWeight: 700,
									}
								: undefined
						}
					>
						{formatAud(total)}
					</span>
				</div>
			</div>
		</div>
	);
}

/**
 * External invoice PDF built with @react-pdf/renderer.
 * Declarative, maintainable layout matching the reference design.
 */

import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import {
	invoicePdfColors,
	invoicePdfFontSizes,
	invoicePdfSpacing,
} from "./invoice-pdf-styles";
import {
	DATE_LABEL,
	DUE_DATE_LABEL,
	GST_LABEL,
	INVOICE_TITLE,
	SUBTOTAL_LABEL,
	TOTAL_INC_GST_LABEL,
} from "./invoice-template";
import { formatCurrency, formatDate } from "./pdf-utils";

const MARGIN = 50;

const styles = StyleSheet.create({
	page: {
		padding: MARGIN,
		fontFamily: "Helvetica",
	},
	letterhead: {
		marginBottom: invoicePdfSpacing.sectionGap,
		borderBottomWidth: invoicePdfSpacing.dividerThickness,
		borderBottomColor: invoicePdfColors.border,
		paddingBottom: invoicePdfSpacing.sectionGap,
	},
	letterheadCompany: {
		fontSize: invoicePdfFontSizes.invoiceNumberSize,
		fontWeight: "bold",
		color: invoicePdfColors.body,
		marginBottom: invoicePdfSpacing.headerGap,
	},
	letterheadLine: {
		fontSize: invoicePdfFontSizes.descriptionSize,
		color: invoicePdfColors.muted,
		marginBottom: invoicePdfSpacing.headerGap,
		whiteSpace: "pre-wrap" as const,
	},
	headerRow: {
		flexDirection: "row" as const,
		justifyContent: "space-between" as const,
		alignItems: "flex-start" as const,
		marginBottom: invoicePdfSpacing.sectionGap,
	},
	headerLeft: {},
	headerRight: {
		alignItems: "flex-end" as const,
	},
	title: {
		fontSize: invoicePdfFontSizes.titleSize,
		fontWeight: "bold",
		color: invoicePdfColors.body,
		marginBottom: invoicePdfSpacing.headerGap,
	},
	invoiceNumber: {
		fontSize: invoicePdfFontSizes.invoiceNumberSize,
		color: invoicePdfColors.muted,
		marginBottom: invoicePdfSpacing.headerGap,
	},
	subtitle: {
		fontSize: invoicePdfFontSizes.descriptionSize,
		color: invoicePdfColors.muted,
		marginBottom: invoicePdfSpacing.headerGap,
	},
	dateLabel: {
		fontSize: invoicePdfFontSizes.dateLabelSize,
		color: invoicePdfColors.muted,
		marginBottom: invoicePdfSpacing.headerGap,
	},
	dateValue: {
		fontSize: invoicePdfFontSizes.dateValueSize,
		fontWeight: "bold",
		color: invoicePdfColors.body,
		marginBottom: invoicePdfSpacing.headerGap,
	},
	divider: {
		height: invoicePdfSpacing.dividerThickness,
		backgroundColor: invoicePdfColors.border,
		marginBottom: invoicePdfSpacing.sectionGap,
	},
	table: {
		borderWidth: invoicePdfSpacing.dividerThickness,
		borderColor: invoicePdfColors.border,
		marginBottom: invoicePdfSpacing.tableToTotalsGap,
		borderRadius: 4,
	},
	tableHeader: {
		flexDirection: "row" as const,
		padding: invoicePdfSpacing.tableHeaderPadding,
		borderBottomWidth: invoicePdfSpacing.dividerThickness,
		borderBottomColor: invoicePdfColors.border,
	},
	tableHeaderCell: {
		fontSize: invoicePdfFontSizes.tableHeaderSize,
		fontWeight: "bold",
		color: invoicePdfColors.body,
	},
	tableRow: {
		flexDirection: "row" as const,
		padding: invoicePdfSpacing.tableHeaderPadding,
		borderBottomWidth: invoicePdfSpacing.dividerThickness,
		borderBottomColor: invoicePdfColors.border,
	},
	tableCell: {
		fontSize: invoicePdfFontSizes.tableCellSize,
		color: invoicePdfColors.body,
	},
	tableCellBold: {
		fontSize: invoicePdfFontSizes.tableCellSize,
		fontWeight: "bold",
		color: invoicePdfColors.body,
	},
	totalsBlock: {
		alignSelf: "flex-end" as const,
		width: invoicePdfSpacing.totalsBlockWidth,
		borderTopWidth: invoicePdfSpacing.dividerThickness,
		borderTopColor: invoicePdfColors.border,
		paddingTop: invoicePdfSpacing.totalsDividerMargin,
		marginTop: invoicePdfSpacing.totalsDividerMargin,
	},
	totalsRow: {
		flexDirection: "row" as const,
		justifyContent: "space-between" as const,
		marginBottom: invoicePdfSpacing.totalsGap,
	},
	totalsLabel: {
		fontSize: invoicePdfFontSizes.totalsLabelSize,
		color: invoicePdfColors.muted,
	},
	totalsValue: {
		fontSize: invoicePdfFontSizes.totalsValueSize,
		color: invoicePdfColors.body,
	},
	totalsDivider: {
		height: invoicePdfSpacing.dividerThickness,
		backgroundColor: invoicePdfColors.totalsTotalDivider,
		marginVertical: invoicePdfSpacing.totalsDividerMargin,
	},
	totalRow: {
		flexDirection: "row" as const,
		justifyContent: "space-between" as const,
		alignItems: "center" as const,
	},
	totalLabel: {
		fontSize: invoicePdfFontSizes.totalDueSize,
		fontWeight: "bold",
		color: invoicePdfColors.body,
	},
	totalValue: {
		fontSize: invoicePdfFontSizes.totalDueValueSize,
		fontWeight: "bold",
		color: invoicePdfColors.body,
	},
	colDesc: { flex: 2, paddingRight: 8 },
	colQty: { width: 60, textAlign: "right" as const },
	colAmt: { width: 80, textAlign: "right" as const },
	colTotal: { width: 90, textAlign: "right" as const },
});

function sanitizeText(text: string): string {
	return text.replace(/[^\x20-\x7e]/g, " ").trim();
}

export interface ExternalInvoiceLineItem {
	description?: string | null;
	amount?: number;
	quantity?: number;
	total?: number;
}

export interface ExternalInvoicePDFProps {
	invoiceNumber: string;
	invoiceDate: string;
	dueDate?: string | null;
	subtitle?: string | null;
	lineItems: ExternalInvoiceLineItem[];
	subtotal: number;
	gstAmount: number;
	totalIncGst: number;
	gstIncluded: boolean;
	issuerCompanyName?: string | null;
	issuerAbn?: string | null;
	issuerAddress?: string | null;
}

export function ExternalInvoicePDF({
	invoiceNumber,
	invoiceDate,
	dueDate,
	subtitle,
	lineItems,
	subtotal,
	gstAmount,
	totalIncGst,
	gstIncluded,
	issuerCompanyName,
	issuerAbn,
	issuerAddress,
}: ExternalInvoicePDFProps) {
	const formattedDate =
		sanitizeText(formatDate(invoiceDate)) || invoiceDate.slice(0, 10);
	const formattedDue = dueDate
		? sanitizeText(formatDate(dueDate)) || dueDate.slice(0, 10)
		: null;
	const hasLetterhead = Boolean(
		issuerCompanyName || issuerAbn || issuerAddress,
	);

	return (
		<Document>
			<Page size="A4" style={styles.page}>
				{hasLetterhead && (
					<View style={styles.letterhead}>
						{issuerCompanyName && (
							<Text style={styles.letterheadCompany}>
								{sanitizeText(issuerCompanyName)}
							</Text>
						)}
						{issuerAbn && (
							<Text style={styles.letterheadLine}>
								ABN: {sanitizeText(issuerAbn)}
							</Text>
						)}
						{issuerAddress &&
							sanitizeText(issuerAddress)
								.split(/\r?\n/)
								.slice(0, 4)
								.map((line, i) => (
									<Text key={i} style={styles.letterheadLine}>
										{line.slice(0, 70)}
									</Text>
								))}
					</View>
				)}

				<View style={styles.headerRow}>
					<View style={styles.headerLeft}>
						<Text style={styles.title}>{INVOICE_TITLE.toUpperCase()}</Text>
						<Text style={styles.invoiceNumber}>
							{sanitizeText(invoiceNumber)}
						</Text>
						{subtitle && sanitizeText(subtitle).slice(0, 60) && (
							<Text style={styles.subtitle}>
								{sanitizeText(subtitle).slice(0, 60)}
							</Text>
						)}
					</View>
					<View style={styles.headerRight}>
						<Text style={styles.dateLabel}>{DATE_LABEL}</Text>
						<Text style={styles.dateValue}>{formattedDate}</Text>
						{dueDate && (
							<>
								<Text style={styles.dateLabel}>{DUE_DATE_LABEL}</Text>
								<Text style={styles.dateValue}>{formattedDue}</Text>
							</>
						)}
					</View>
				</View>

				<View style={styles.divider} />

				<View style={styles.table}>
					<View style={styles.tableHeader}>
						<Text style={[styles.tableHeaderCell, styles.colDesc]}>
							Description
						</Text>
						<Text style={[styles.tableHeaderCell, styles.colQty]}>
							Quantity
						</Text>
						<Text style={[styles.tableHeaderCell, styles.colAmt]}>Amount</Text>
						<Text style={[styles.tableHeaderCell, styles.colTotal]}>Total</Text>
					</View>
					{lineItems.map((item, i) => {
						const qty = item.quantity ?? 1;
						const amt = item.amount ?? 0;
						const total = item.total ?? amt * qty;
						const desc =
							sanitizeText(item.description ?? "-").slice(0, 45) || "-";
						return (
							<View key={i} style={styles.tableRow}>
								<Text style={[styles.tableCell, styles.colDesc]}>{desc}</Text>
								<Text style={[styles.tableCell, styles.colQty]}>
									{String(qty)}
								</Text>
								<Text style={[styles.tableCell, styles.colAmt]}>
									{formatCurrency(amt)}
								</Text>
								<Text style={[styles.tableCellBold, styles.colTotal]}>
									{formatCurrency(total)}
								</Text>
							</View>
						);
					})}
				</View>

				<View style={styles.totalsBlock}>
					<View style={styles.totalsRow}>
						<Text style={styles.totalsLabel}>{SUBTOTAL_LABEL}</Text>
						<Text style={styles.totalsValue}>{formatCurrency(subtotal)}</Text>
					</View>
					<View style={styles.totalsRow}>
						<Text style={styles.totalsLabel}>{GST_LABEL}</Text>
						<Text style={styles.totalsValue}>{formatCurrency(gstAmount)}</Text>
					</View>
					<View style={styles.totalsDivider} />
					<View style={styles.totalRow}>
						<Text style={styles.totalLabel}>
							{gstIncluded && gstAmount > 0 ? TOTAL_INC_GST_LABEL : "Total"}
						</Text>
						<Text style={styles.totalValue}>{formatCurrency(totalIncGst)}</Text>
					</View>
				</View>
			</Page>
		</Document>
	);
}

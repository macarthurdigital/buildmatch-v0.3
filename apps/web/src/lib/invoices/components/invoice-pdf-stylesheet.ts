/**
 * Shared StyleSheet for invoice React PDF components.
 * Single source so all invoice PDFs share the same layout and spacing.
 */

import { StyleSheet } from "@react-pdf/renderer";
import {
	invoicePdfColors,
	invoicePdfFontSizes,
	invoicePdfSpacing,
} from "../invoice-pdf-styles";

export const invoicePdfStylesheet = StyleSheet.create({
	page: {
		padding: 50,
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
	sectionLabel: {
		fontSize: invoicePdfFontSizes.dateLabelSize,
		color: invoicePdfColors.muted,
		marginBottom: invoicePdfSpacing.headerGap,
	},
	sectionValue: {
		fontSize: invoicePdfFontSizes.tableCellSize,
		color: invoicePdfColors.body,
		marginBottom: invoicePdfSpacing.headerGap,
	},
	sectionHeader: {
		fontSize: invoicePdfFontSizes.tableHeaderSize,
		fontWeight: "bold",
		color: invoicePdfColors.body,
		marginBottom: invoicePdfSpacing.headerGap,
		marginTop: invoicePdfSpacing.headerGap,
	},
	/** Wrapper for section headers (e.g. FROM/TO) – consistent vertical rhythm with External invoice */
	sectionHeaderWrap: {
		marginTop: invoicePdfSpacing.sectionGap,
		marginBottom: invoicePdfSpacing.sectionGap,
	},
	colDesc: { flex: 2, paddingRight: 8 },
	colUnit: { width: 50, paddingRight: 8 },
	colRate: { width: 70, textAlign: "right" as const },
	colQty: { width: 60, textAlign: "right" as const },
	colTotal: { width: 90, textAlign: "right" as const },
});

/** Column layout variants for tables */
export const colStyles = {
	colDesc: { flex: 2, paddingRight: 8 },
	colDescNarrow: { flex: 1, paddingRight: 8 },
	colQty: { width: 60, textAlign: "right" as const },
	colAmt: { width: 80, textAlign: "right" as const },
	colTotal: { width: 90, textAlign: "right" as const },
	colMargin: { width: 70, textAlign: "right" as const },
	colUnit: { width: 50, paddingRight: 8 },
	colRate: { width: 70, textAlign: "right" as const },
};

/**
 * Timesheet export PDF built with @react-pdf/renderer.
 * Styling and layout aligned with ExternalInvoicePDF (invoice-pdf-styles).
 */

import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatCurrency, formatDate } from "@/lib/invoices/pdf-utils";
import {
	invoicePdfColors,
	invoicePdfFontSizes,
	invoicePdfSpacing,
} from "@/lib/invoices/invoice-pdf-styles";
import {
	calculateLabourTotal,
	calculateTimeLogTotal,
	parseMaterialItems,
	parseWorkerDetails,
	sanitizeMarginPercent,
} from "@/lib/time-log-types";
import type { TimesheetExportLog } from "./types";

const MARGIN = 50;
const ROWS_PER_PAGE = 25;
const GENERATED_LABEL = "Generated";

const styles = StyleSheet.create({
	page: {
		padding: MARGIN,
		fontFamily: "Helvetica",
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
	colDate: { width: 90, paddingRight: 8 },
	colDesc: { flex: 1, paddingRight: 8 },
	colHours: { width: 60, textAlign: "right" as const },
	colAmount: { width: 80, textAlign: "right" as const },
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
	attachmentsNote: {
		fontSize: invoicePdfFontSizes.totalsLabelSize,
		color: invoicePdfColors.muted,
		marginTop: invoicePdfSpacing.sectionGap,
	},
	pageBreak: {
		break: "page" as const,
	},
});

function getLogHours(log: TimesheetExportLog): number {
	const details = parseWorkerDetails(log.worker_details);
	if (details.length > 0) return details.reduce((sum, w) => sum + w.hours, 0);
	return Number(log.hours_worked) || 0;
}

function getLogAmount(log: TimesheetExportLog): number {
	const workerDetails = parseWorkerDetails(log.worker_details);
	const materialItems = parseMaterialItems(log.material_items);
	if (workerDetails.length > 0 || materialItems.length > 0) {
		return calculateTimeLogTotal({
			labourTotal: calculateLabourTotal(workerDetails),
			materialItems,
			materialsMarginApplied: sanitizeMarginPercent(log.materials_margin_applied),
		});
	}
	if (log.total_amount != null && Number.isFinite(log.total_amount)) return log.total_amount;
	return 0;
}

export interface TimesheetExportPDFProps {
	title: string;
	subtitle?: string | null;
	timeLogs: TimesheetExportLog[];
	attachmentUrls: { url: string; label?: string }[];
}

export function TimesheetExportPDF({
	title,
	subtitle,
	timeLogs,
	attachmentUrls,
}: TimesheetExportPDFProps) {
	let totalHours = 0;
	let totalAmount = 0;
	const rowsWithTotals = timeLogs.map((log) => {
		const hours = getLogHours(log);
		const amount = getLogAmount(log);
		totalHours += hours;
		totalAmount += amount;
		return { log, hours, amount };
	});

	// Split into pages of ROWS_PER_PAGE
	const pages: { rows: typeof rowsWithTotals }[] = [];
	for (let i = 0; i < rowsWithTotals.length; i += ROWS_PER_PAGE) {
		pages.push({ rows: rowsWithTotals.slice(i, i + ROWS_PER_PAGE) });
	}
	if (pages.length === 0) pages.push({ rows: [] });

	const generatedDate = formatDate(new Date());

	return (
		<Document>
			{pages.map((page, pageIdx) => (
				<Page key={pageIdx} size="A4" style={styles.page}>
					{pageIdx === 0 && (
						<>
							<View style={styles.headerRow}>
								<View style={styles.headerLeft}>
									<Text style={styles.title}>{title.toUpperCase()}</Text>
									{subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
								</View>
								<View style={styles.headerRight}>
									<Text style={styles.dateLabel}>{GENERATED_LABEL}</Text>
									<Text style={styles.dateValue}>{generatedDate}</Text>
								</View>
							</View>
							<View style={styles.divider} />
						</>
					)}

					<View style={styles.table}>
						<View style={styles.tableHeader}>
							<Text style={[styles.tableHeaderCell, styles.colDate]}>Date</Text>
							<Text style={[styles.tableHeaderCell, styles.colDesc]}>Description</Text>
							<Text style={[styles.tableHeaderCell, styles.colHours]}>Hours</Text>
							<Text style={[styles.tableHeaderCell, styles.colAmount]}>Amount</Text>
						</View>
						{page.rows.map(({ log, hours, amount }, i) => (
							<View key={i} style={styles.tableRow}>
								<Text style={[styles.tableCell, styles.colDate]}>
									{formatDate(log.work_date)}
								</Text>
								<Text style={[styles.tableCell, styles.colDesc]}>
									{(log.description ?? "—").slice(0, 40)}
								</Text>
								<Text style={[styles.tableCell, styles.colHours]}>
									{hours.toFixed(1)}
								</Text>
								<Text style={[styles.tableCellBold, styles.colAmount]}>
									{formatCurrency(amount)}
								</Text>
							</View>
						))}
					</View>

					{pageIdx === pages.length - 1 && (
						<>
							<View style={styles.totalsBlock}>
								<View style={styles.totalsRow}>
									<Text style={styles.totalsLabel}>Total hours</Text>
									<Text style={styles.totalsValue}>{totalHours.toFixed(1)}</Text>
								</View>
								<View style={styles.totalsDivider} />
								<View style={styles.totalRow}>
									<Text style={styles.totalLabel}>Total amount</Text>
									<Text style={styles.totalValue}>
										{formatCurrency(totalAmount)}
									</Text>
								</View>
							</View>

							{attachmentUrls.length > 0 && (
								<Text style={styles.attachmentsNote}>
									Supporting receipts and documents attached.
								</Text>
							)}
						</>
					)}
				</Page>
			))}
		</Document>
	);
}

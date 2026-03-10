/**
 * Timesheet export PDF built with @react-pdf/renderer.
 * Summary page with shadcn-style bordered table.
 */

import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatCurrency, formatDate } from "@/lib/invoices/pdf-utils";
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

const styles = StyleSheet.create({
	page: {
		padding: MARGIN,
		fontFamily: "Helvetica",
	},
	title: {
		fontSize: 18,
		fontWeight: "bold",
		color: "#1a1a1a",
		marginBottom: 24,
	},
	subtitle: {
		fontSize: 12,
		color: "#666666",
		marginBottom: 20,
	},
	generated: {
		fontSize: 10,
		color: "#808080",
		marginBottom: 28,
	},
	table: {
		borderWidth: 1,
		borderColor: "#e0e0e0",
		borderRadius: 4,
		marginBottom: 24,
	},
	tableHeader: {
		flexDirection: "row" as const,
		padding: 12,
		borderBottomWidth: 1,
		borderBottomColor: "#e0e0e0",
	},
	tableHeaderCell: {
		fontSize: 10,
		fontWeight: "bold",
		color: "#4d4d4d",
	},
	tableRow: {
		flexDirection: "row" as const,
		padding: 8,
		borderBottomWidth: 1,
		borderBottomColor: "#e0e0e0",
	},
	tableCell: {
		fontSize: 9,
		color: "#333333",
	},
	tableCellBold: {
		fontSize: 9,
		fontWeight: "bold",
		color: "#333333",
	},
	colDate: { width: 90, paddingRight: 8 },
	colDesc: { flex: 1, paddingRight: 8 },
	colHours: { width: 60, textAlign: "right" as const },
	colAmount: { width: 80, textAlign: "right" as const },
	divider: {
		height: 1,
		backgroundColor: "#d9d9d9",
		marginVertical: 12,
	},
	totalsRow: {
		flexDirection: "row" as const,
		justifyContent: "flex-end",
		gap: 80,
		marginBottom: 8,
	},
	totalsLabel: {
		fontSize: 10,
		color: "#666666",
	},
	totalsValue: {
		fontSize: 10,
		fontWeight: "bold",
		color: "#333333",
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

	return (
		<Document>
			{pages.map((page, pageIdx) => (
				<Page key={pageIdx} size="A4" style={styles.page}>
					{pageIdx === 0 && (
						<>
							<Text style={styles.title}>{title}</Text>
							{subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
							<Text style={styles.generated}>Generated: {formatDate(new Date())}</Text>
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
							<View style={styles.divider} />
							<View style={styles.totalsRow}>
								<Text style={styles.totalsLabel}>Total hours</Text>
								<Text style={styles.totalsValue}>{totalHours.toFixed(1)}</Text>
							</View>
							<View style={styles.totalsRow}>
								<Text style={styles.totalsLabel}>Total amount</Text>
								<Text style={styles.totalsValue}>
									{formatCurrency(totalAmount)}
								</Text>
							</View>

							{attachmentUrls.length > 0 && (
								<Text style={{ ...styles.totalsLabel, marginTop: 24 }}>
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

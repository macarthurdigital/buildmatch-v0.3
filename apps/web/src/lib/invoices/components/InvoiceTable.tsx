/**
 * Reusable table for invoice PDFs. Renders header row and rows with configurable cells.
 */

import { Text, View } from "@react-pdf/renderer";
import { colStyles, invoicePdfStylesheet } from "./invoice-pdf-stylesheet";

export interface InvoiceTableCol {
	/** Header label */
	header: string;
	/** Style key from colStyles or inline width/flex */
	style: Record<string, unknown>;
}

export interface InvoiceTableRow {
	cells: string[];
	/** Index of cell to render bold (e.g. total column) */
	boldIndex?: number;
}

export interface InvoiceTableProps {
	columns: InvoiceTableCol[];
	rows: InvoiceTableRow[];
}

export function InvoiceTable({ columns, rows }: InvoiceTableProps) {
	return (
		<View style={invoicePdfStylesheet.table}>
			<View style={invoicePdfStylesheet.tableHeader}>
				{columns.map((col, i) => (
					<Text
						key={i}
						style={[
							invoicePdfStylesheet.tableHeaderCell,
							col.style as Record<string, unknown>,
						]}
					>
						{col.header}
					</Text>
				))}
			</View>
			{rows.map((row, rowIdx) => (
				<View key={rowIdx} style={invoicePdfStylesheet.tableRow}>
					{row.cells.map((cell, cellIdx) => (
						<Text
							key={cellIdx}
							style={[
								row.boldIndex === cellIdx
									? invoicePdfStylesheet.tableCellBold
									: invoicePdfStylesheet.tableCell,
								columns[cellIdx]?.style as Record<string, unknown>,
							]}
						>
							{cell}
						</Text>
					))}
				</View>
			))}
		</View>
	);
}

export { colStyles };

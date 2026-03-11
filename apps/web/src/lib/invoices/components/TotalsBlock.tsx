/**
 * Reusable totals block: optional rows (label + value) then divider and total row.
 */

import { Text, View } from "@react-pdf/renderer";
import { formatCurrency } from "../pdf-utils";
import { invoicePdfStylesheet } from "./invoice-pdf-stylesheet";

export interface TotalsRow {
	label: string;
	value: string | number;
}

export interface TotalsBlockProps {
	/** Rows above the divider (e.g. Subtotal, GST, Total hours, Total margin) */
	rows?: TotalsRow[];
	/** Final total row label (e.g. "Total (inc. GST)", "Total Due") */
	totalLabel: string;
	/** Final total value (number formatted as currency, or string) */
	totalValue: number | string;
}

export function TotalsBlock({
	rows = [],
	totalLabel,
	totalValue,
}: TotalsBlockProps) {
	const formatVal = (v: string | number) =>
		typeof v === "number" ? formatCurrency(v) : v;

	return (
		<View style={invoicePdfStylesheet.totalsBlock}>
			{rows.map((row, i) => (
				<View key={i} style={invoicePdfStylesheet.totalsRow}>
					<Text style={invoicePdfStylesheet.totalsLabel}>{row.label}</Text>
					<Text style={invoicePdfStylesheet.totalsValue}>
						{formatVal(row.value)}
					</Text>
				</View>
			))}
			<View style={invoicePdfStylesheet.totalsDivider} />
			<View style={invoicePdfStylesheet.totalRow}>
				<Text style={invoicePdfStylesheet.totalLabel}>{totalLabel}</Text>
				<Text style={invoicePdfStylesheet.totalValue}>
					{formatVal(totalValue)}
				</Text>
			</View>
		</View>
	);
}

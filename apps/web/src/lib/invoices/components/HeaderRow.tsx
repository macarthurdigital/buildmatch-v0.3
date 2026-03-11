/**
 * Reusable header row: title + optional subtitle on left; date pairs on right.
 */

import { Text, View } from "@react-pdf/renderer";
import { sanitizeText } from "../pdf-utils";
import { invoicePdfStylesheet } from "./invoice-pdf-stylesheet";

export interface DatePair {
	label: string;
	value: string;
}

export interface HeaderRowProps {
	title: string;
	subtitle?: string | null;
	/** Right column: label/value pairs (e.g. Date, Due date) */
	datePairs?: DatePair[];
}

export function HeaderRow({ title, subtitle, datePairs = [] }: HeaderRowProps) {
	const safeTitle = sanitizeText(title);
	const safeSubtitle = subtitle ? sanitizeText(subtitle).slice(0, 60) : null;

	return (
		<View style={invoicePdfStylesheet.headerRow}>
			<View style={invoicePdfStylesheet.headerLeft}>
				<Text style={invoicePdfStylesheet.title}>
					{safeTitle.toUpperCase()}
				</Text>
				{safeSubtitle && (
					<Text style={invoicePdfStylesheet.subtitle}>{safeSubtitle}</Text>
				)}
			</View>
			<View style={invoicePdfStylesheet.headerRight}>
				{datePairs.map((pair, i) => (
					<View key={i}>
						<Text style={invoicePdfStylesheet.dateLabel}>{pair.label}</Text>
						<Text style={invoicePdfStylesheet.dateValue}>
							{sanitizeText(pair.value)}
						</Text>
					</View>
				))}
			</View>
		</View>
	);
}

/**
 * Reusable letterhead block for invoice PDFs.
 */

import { Text, View } from "@react-pdf/renderer";
import { sanitizeText } from "../pdf-utils";
import { invoicePdfStylesheet } from "./invoice-pdf-stylesheet";

export interface LetterheadProps {
	companyName?: string | null;
	abn?: string | null;
	address?: string | null;
}

export function Letterhead({
	companyName,
	abn,
	address,
}: LetterheadProps) {
	const hasLetterhead = Boolean(companyName || abn || address);
	if (!hasLetterhead) return <View />;

	return (
		<View style={invoicePdfStylesheet.letterhead}>
			{companyName && (
				<Text style={invoicePdfStylesheet.letterheadCompany}>
					{sanitizeText(companyName)}
				</Text>
			)}
			{abn && (
				<Text style={invoicePdfStylesheet.letterheadLine}>
					ABN: {sanitizeText(abn)}
				</Text>
			)}
			{address &&
				sanitizeText(address)
					.split(/\r?\n/)
					.slice(0, 4)
					.map((line, i) => (
						<Text key={i} style={invoicePdfStylesheet.letterheadLine}>
							{line.slice(0, 70)}
						</Text>
					))}
		</View>
	);
}

/**
 * Client invoice summary page for the merged PDF (summary + appended subcontractor PDFs).
 * Built with @react-pdf/renderer; matches ExternalInvoicePDF layout and invoice-pdf-styles.
 */

import { Document, Page, Text, View } from "@react-pdf/renderer";
import { formatCurrency, formatDate, sanitizeText } from "./pdf-utils";
import {
	INVOICE_TITLE,
	BILL_TO_LABEL,
	SUBTOTAL_LABEL,
	TOTAL_MARGIN_LABEL,
	GST_LABEL,
	TOTAL_DUE_LABEL,
	NOTES_LABEL,
	PAYMENT_DETAILS_LABEL,
	DATE_LABEL,
	DUE_DATE_LABEL,
} from "./invoice-template";
import {
	Letterhead,
	HeaderRow,
	InvoiceTable,
	TotalsBlock,
	invoicePdfStylesheet,
	colStyles,
} from "./components";

export interface ClientInvoiceLineItem {
	description?: string | null;
	amount?: number;
	margin_percent?: number;
	total?: number;
}

export interface ClientInvoicePDFProps {
	issuerCompanyName?: string | null;
	issuerAbn?: string | null;
	issuerAddress?: string | null;
	invoiceNumber: string;
	invoiceDate: string;
	dueDate?: string | null;
	clientName?: string | null;
	lineItems: ClientInvoiceLineItem[];
	subtotal: number;
	marginAmount: number;
	gstIncluded: boolean;
	gstAmount: number;
	total: number;
	notes?: string | null;
	paymentAccountName?: string | null;
	paymentBsb?: string | null;
	paymentAccountNumber?: string | null;
	paymentInstructions?: string | null;
}

const clientTableColumns = [
	{ header: "Description", style: colStyles.colDesc },
	{ header: "Amount", style: colStyles.colAmt },
	{ header: "Margin", style: colStyles.colMargin },
	{ header: "Total", style: colStyles.colTotal },
];

export function ClientInvoicePDF(props: ClientInvoicePDFProps) {
	const {
		issuerCompanyName,
		issuerAbn,
		issuerAddress,
		invoiceNumber,
		invoiceDate,
		dueDate,
		clientName,
		lineItems,
		subtotal,
		marginAmount,
		gstIncluded,
		gstAmount,
		total,
		notes,
		paymentAccountName,
		paymentBsb,
		paymentAccountNumber,
		paymentInstructions,
	} = props;

	const datePairs = [
		{ label: DATE_LABEL, value: formatDate(invoiceDate) },
		...(dueDate ? [{ label: DUE_DATE_LABEL, value: formatDate(dueDate) }] as const : []),
	];

	const rows = (lineItems ?? []).map((item) => {
		const desc = sanitizeText(item.description ?? "-").slice(0, 35) || "-";
		const amt = Number(item.amount ?? 0);
		const marginPct = item.margin_percent ?? 0;
		const rowTotal = Number(item.total ?? amt);
		return {
			cells: [
				desc.length > 35 ? desc.slice(0, 32) + "..." : desc,
				formatCurrency(amt),
				`${marginPct}%`,
				formatCurrency(rowTotal),
			],
			boldIndex: 3,
		};
	});

	const totalsRows = [
		{ label: SUBTOTAL_LABEL, value: subtotal },
		{ label: TOTAL_MARGIN_LABEL, value: marginAmount },
		...(gstIncluded && gstAmount > 0
			? [{ label: GST_LABEL, value: gstAmount }]
			: []),
	];
	const totalLabel = gstIncluded && gstAmount > 0 ? TOTAL_DUE_LABEL : "Total Due";

	const hasPaymentDetails =
		paymentAccountName || paymentBsb || paymentAccountNumber || paymentInstructions;

	return (
		<Document>
			<Page size="A4" style={invoicePdfStylesheet.page}>
				<Letterhead
					companyName={issuerCompanyName}
					abn={issuerAbn}
					address={issuerAddress}
				/>

				<HeaderRow
					title={INVOICE_TITLE}
					subtitle={invoiceNumber}
					datePairs={datePairs}
				/>

				<View style={invoicePdfStylesheet.divider} />

				{clientName && (
					<View style={{ marginBottom: 24 }}>
						<Text style={invoicePdfStylesheet.dateLabel}>{BILL_TO_LABEL}</Text>
						<Text style={invoicePdfStylesheet.dateValue}>
							{sanitizeText(clientName)}
						</Text>
					</View>
				)}

				<InvoiceTable
					columns={clientTableColumns}
					rows={rows}
				/>

				<TotalsBlock
					rows={totalsRows}
					totalLabel={totalLabel}
					totalValue={total}
				/>

				{notes && sanitizeText(notes) && (
					<View style={{ marginTop: 24 }}>
						<Text style={invoicePdfStylesheet.sectionLabel}>{NOTES_LABEL}</Text>
						{sanitizeText(notes)
							.split(/\r?\n/)
							.slice(0, 3)
							.map((line, i) => (
								<Text
									key={i}
									style={invoicePdfStylesheet.sectionValue}
								>
									{line.slice(0, 80)}
								</Text>
							))}
					</View>
				)}

				{hasPaymentDetails && (
					<View style={{ marginTop: 24 }}>
						<Text
							style={[
								invoicePdfStylesheet.tableHeaderCell,
								{ marginBottom: 8 },
							]}
						>
							{PAYMENT_DETAILS_LABEL}
						</Text>
						{paymentAccountName && (
							<Text style={invoicePdfStylesheet.sectionValue}>
								Account Name: {sanitizeText(String(paymentAccountName))}
							</Text>
						)}
						{paymentBsb && (
							<Text style={invoicePdfStylesheet.sectionValue}>
								BSB: {sanitizeText(String(paymentBsb))}
							</Text>
						)}
						{paymentAccountNumber && (
							<Text style={invoicePdfStylesheet.sectionValue}>
								Account Number: {sanitizeText(String(paymentAccountNumber))}
							</Text>
						)}
						{paymentInstructions && (
							<Text style={invoicePdfStylesheet.sectionValue}>
								{sanitizeText(String(paymentInstructions)).slice(0, 80)}
							</Text>
						)}
					</View>
				)}

				<Text
					style={[
						invoicePdfStylesheet.letterheadLine,
						{ marginTop: 320 },
					]}
				>
					Supporting documentation attached
				</Text>
			</Page>
		</Document>
	);
}

/**
 * Payment invoice PDF (builder pays subcontractor). Built with @react-pdf/renderer.
 * Used by ensure-stripe-invoice-in-depot. Layout matches invoice-pdf-styles.
 */

import { Document, Page, Text, View } from "@react-pdf/renderer";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";
import {
	PLATFORM_FEE_LABEL,
	platformFeeCentsToDollars,
} from "@/lib/platform-fees";
import { invoicePdfStylesheet, Letterhead } from "./components";
import { invoicePdfColors, invoicePdfSpacing } from "./invoice-pdf-styles";
import { DATE_LABEL, INVOICE_TITLE, REFERENCE_LABEL } from "./invoice-template";
import { formatCurrency, formatDate, sanitizeText } from "./pdf-utils";

export interface PaymentInvoiceLineItem {
	description: string;
	unit?: string;
	unitRate: number;
	quantity: number;
	lineTotal: number;
}

export interface PaymentInvoicePDFProps {
	amount: number;
	paidAt: Date | string;
	description: string;
	stripePaymentIntentId: string;
	applicationFeeAmountCents?: number;
	stripeFeeAmountCents?: number;
	builder: ContractPdfBuilder | null;
	subcontractor: ContractPdfSubcontractor | null;
	jobId?: string;
	lineItems?: PaymentInvoiceLineItem[];
}

function FieldPair({ label, value }: { label: string; value: string }) {
	const safe = sanitizeText(value).slice(0, 60) || "—";
	return (
		<View style={{ marginBottom: invoicePdfSpacing.headerGap }}>
			<Text style={invoicePdfStylesheet.sectionLabel}>{label}</Text>
			<Text style={invoicePdfStylesheet.sectionValue}>{safe}</Text>
		</View>
	);
}

function SectionHeader({ title }: { title: string }) {
	return (
		<View style={invoicePdfStylesheet.sectionHeaderWrap}>
			<View
				style={{
					width: 3,
					height: 14,
					backgroundColor: invoicePdfColors.border,
					marginBottom: invoicePdfSpacing.headerGap,
				}}
			/>
			<Text style={invoicePdfStylesheet.sectionHeader}>
				{sanitizeText(title).toUpperCase()}
			</Text>
			<View
				style={{
					height: invoicePdfSpacing.dividerThickness,
					backgroundColor: invoicePdfColors.border,
					marginTop: invoicePdfSpacing.headerGap,
					marginBottom: invoicePdfSpacing.headerGap,
				}}
			/>
		</View>
	);
}

const paymentTableColumns = [
	{ header: "Description", style: invoicePdfStylesheet.colDesc },
	{ header: "Unit", style: invoicePdfStylesheet.colUnit },
	{ header: "Rate", style: invoicePdfStylesheet.colRate },
	{ header: "Qty", style: invoicePdfStylesheet.colQty },
	{ header: "Amount", style: invoicePdfStylesheet.colTotal },
];

export function PaymentInvoicePDF(props: PaymentInvoicePDFProps) {
	const {
		amount,
		paidAt,
		description,
		stripePaymentIntentId,
		applicationFeeAmountCents = 0,
		stripeFeeAmountCents = 0,
		builder,
		subcontractor,
		jobId,
		lineItems,
	} = props;

	const shortRef = jobId
		? `INV-${jobId.substring(0, 8).toUpperCase()}`
		: `INV-${stripePaymentIntentId.substring(0, 12)}`;
	const formattedDate = formatDate(paidAt);
	const feeCents = Number(applicationFeeAmountCents ?? 0);
	const stripeFeeCents = Number(stripeFeeAmountCents ?? 0);
	const totalCents = Number(amount);
	const showItemised =
		(feeCents > 0 || stripeFeeCents > 0) &&
		totalCents >= feeCents + stripeFeeCents;

	const totalsRows: { label: string; value: number }[] = [];
	if (showItemised) {
		const netToSubCents = totalCents - feeCents - stripeFeeCents;
		totalsRows.push({
			label:
				description.length > 50
					? description.slice(0, 47) + "..."
					: description,
			value: netToSubCents / 100,
		});
		if (feeCents > 0) {
			totalsRows.push({
				label: PLATFORM_FEE_LABEL,
				value: platformFeeCentsToDollars(feeCents),
			});
		}
		if (stripeFeeCents > 0) {
			totalsRows.push({
				label: "Stripe processing fee",
				value: stripeFeeCents / 100,
			});
		}
	}

	const tableRows =
		lineItems && lineItems.length > 0
			? lineItems.map((item) => ({
					cells: [
						item.description.length > 32
							? item.description.slice(0, 29) + "…"
							: item.description,
						item.unit ?? "—",
						formatCurrency(item.unitRate),
						String(item.quantity),
						formatCurrency(item.lineTotal),
					],
					boldIndex: 4,
				}))
			: [];

	return (
		<Document>
			<Page size="A4" style={invoicePdfStylesheet.page}>
				<Letterhead
					companyName={builder?.company_name ?? undefined}
					abn={builder?.abn ?? undefined}
					address={builder?.company_address ?? undefined}
				/>

				<View style={invoicePdfStylesheet.headerRow}>
					<View style={invoicePdfStylesheet.headerLeft}>
						<Text style={invoicePdfStylesheet.title}>
							{INVOICE_TITLE.toUpperCase()}
						</Text>
						<Text style={invoicePdfStylesheet.invoiceNumber}>{shortRef}</Text>
						{builder?.company_name && (
							<Text style={invoicePdfStylesheet.subtitle}>
								{sanitizeText(builder.company_name)}
							</Text>
						)}
					</View>
					<View style={invoicePdfStylesheet.headerRight}>
						<Text style={invoicePdfStylesheet.dateLabel}>
							{REFERENCE_LABEL}
						</Text>
						<Text style={invoicePdfStylesheet.dateValue}>{shortRef}</Text>
						<Text style={invoicePdfStylesheet.dateLabel}>{DATE_LABEL}</Text>
						<Text style={invoicePdfStylesheet.dateValue}>{formattedDate}</Text>
					</View>
				</View>

				<View style={invoicePdfStylesheet.divider} />

				<SectionHeader title="1. FROM (PAYER)" />
				{builder ? (
					<>
						<FieldPair label="Company" value={builder.company_name || "—"} />
						<FieldPair label="Contact" value={builder.full_name || "—"} />
						<FieldPair label="ABN" value={builder.abn || "—"} />
						{builder.company_address?.trim() && (
							<FieldPair
								label="Address"
								value={builder.company_address.trim()}
							/>
						)}
						<FieldPair label="Email" value={builder.email || "—"} />
						<FieldPair label="Phone" value={builder.phone || "—"} />
					</>
				) : (
					<>
						<FieldPair label="Company" value="—" />
						<FieldPair label="Contact" value="—" />
						<FieldPair label="ABN" value="—" />
					</>
				)}

				<SectionHeader title="2. TO (PAYEE)" />
				{subcontractor ? (
					<>
						<FieldPair
							label="Business Name"
							value={
								subcontractor.company_name || subcontractor.full_name || "—"
							}
						/>
						<FieldPair label="Contact" value={subcontractor.full_name || "—"} />
						<FieldPair label="ABN" value={subcontractor.abn || "—"} />
						{subcontractor.address?.trim() && (
							<FieldPair label="Address" value={subcontractor.address.trim()} />
						)}
						<FieldPair label="Email" value={subcontractor.email || "—"} />
						<FieldPair label="Phone" value={subcontractor.phone || "—"} />
					</>
				) : (
					<>
						<FieldPair label="Business Name" value="—" />
						<FieldPair label="Contact" value="—" />
						<FieldPair label="ABN" value="—" />
					</>
				)}

				<SectionHeader title="3. DESCRIPTION" />
				{tableRows.length > 0 ? (
					<View style={invoicePdfStylesheet.table}>
						<View style={invoicePdfStylesheet.tableHeader}>
							{paymentTableColumns.map((col, i) => (
								<Text
									key={i}
									style={[invoicePdfStylesheet.tableHeaderCell, col.style]}
								>
									{col.header}
								</Text>
							))}
						</View>
						{tableRows.map((row, rowIdx) => (
							<View key={rowIdx} style={invoicePdfStylesheet.tableRow}>
								{row.cells.map((cell, cellIdx) => (
									<Text
										key={cellIdx}
										style={[
											row.boldIndex === cellIdx
												? invoicePdfStylesheet.tableCellBold
												: invoicePdfStylesheet.tableCell,
											paymentTableColumns[cellIdx]?.style ?? {},
										]}
									>
										{cell}
									</Text>
								))}
							</View>
						))}
					</View>
				) : (
					<FieldPair
						label="Payment for"
						value={
							description.length > 70
								? description.slice(0, 67) + "..."
								: description
						}
					/>
				)}

				<SectionHeader title="4. AMOUNT" />
				{showItemised ? (
					<View style={invoicePdfStylesheet.totalsBlock}>
						{totalsRows.map((row, i) => (
							<View key={i} style={invoicePdfStylesheet.totalsRow}>
								<Text style={invoicePdfStylesheet.totalsLabel}>
									{row.label}
								</Text>
								<Text style={invoicePdfStylesheet.totalsValue}>
									{formatCurrency(row.value)}
								</Text>
							</View>
						))}
						<View style={invoicePdfStylesheet.totalsDivider} />
						<View style={invoicePdfStylesheet.totalRow}>
							<Text style={invoicePdfStylesheet.totalLabel}>Total paid</Text>
							<Text style={invoicePdfStylesheet.totalValue}>
								{formatCurrency(totalCents / 100)}
							</Text>
						</View>
					</View>
				) : (
					<View style={invoicePdfStylesheet.totalsBlock}>
						<View style={invoicePdfStylesheet.totalsDivider} />
						<View style={invoicePdfStylesheet.totalRow}>
							<Text style={invoicePdfStylesheet.totalLabel}>Amount paid</Text>
							<Text style={invoicePdfStylesheet.totalValue}>
								{formatCurrency(totalCents / 100)}
							</Text>
						</View>
					</View>
				)}
			</Page>
		</Document>
	);
}

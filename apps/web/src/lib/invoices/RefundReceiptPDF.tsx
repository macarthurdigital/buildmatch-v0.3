/**
 * Refund receipt PDF. Built with @react-pdf/renderer.
 * Used by ensure-stripe-refund-in-depot. Layout matches invoice-pdf-styles.
 */

import { Document, Page, Text, View } from "@react-pdf/renderer";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";
import { invoicePdfStylesheet, Letterhead } from "./components";
import { invoicePdfColors } from "./invoice-pdf-styles";
import { formatCurrency, formatDate, sanitizeText } from "./pdf-utils";

export interface RefundReceiptPDFProps {
	amountDollars: number;
	refundedAt: Date | string;
	description: string;
	reason?: string | null;
	builder: ContractPdfBuilder | null;
	subcontractor: ContractPdfSubcontractor | null;
	jobId?: string;
	refundReference?: string;
}

function FieldPair({ label, value }: { label: string; value: string }) {
	const safe = sanitizeText(value).slice(0, 60) || "—";
	return (
		<View style={{ marginBottom: 8 }}>
			<Text style={invoicePdfStylesheet.sectionLabel}>{label}</Text>
			<Text style={invoicePdfStylesheet.sectionValue}>{safe}</Text>
		</View>
	);
}

function SectionHeader({ title }: { title: string }) {
	return (
		<View style={{ marginTop: 8, marginBottom: 8 }}>
			<View
				style={{
					width: 3,
					height: 14,
					backgroundColor: invoicePdfColors.border,
					marginBottom: 4,
				}}
			/>
			<Text style={invoicePdfStylesheet.sectionHeader}>
				{sanitizeText(title).toUpperCase()}
			</Text>
			<View
				style={{
					height: 1,
					backgroundColor: invoicePdfColors.border,
					marginTop: 4,
					marginBottom: 8,
				}}
			/>
		</View>
	);
}

const REFUND_TITLE = "Refund receipt";

export function RefundReceiptPDF(props: RefundReceiptPDFProps) {
	const {
		amountDollars,
		refundedAt,
		description,
		reason,
		builder,
		subcontractor,
		jobId,
		refundReference,
	} = props;

	const shortRef =
		refundReference ??
		(jobId
			? `REF-${jobId.substring(0, 8).toUpperCase()}-${formatDate(refundedAt).replace(/\s/g, "")}`
			: `REF-${formatDate(refundedAt).replace(/\s/g, "")}`);
	const formattedDate = formatDate(refundedAt);
	const descLine =
		description.length > 70 ? description.slice(0, 67) + "..." : description;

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
						<Text style={invoicePdfStylesheet.title}>{REFUND_TITLE}</Text>
						{builder?.company_name && (
							<Text style={invoicePdfStylesheet.subtitle}>
								{sanitizeText(builder.company_name)}
							</Text>
						)}
					</View>
					<View style={invoicePdfStylesheet.headerRight}>
						<Text style={invoicePdfStylesheet.subtitle}>BuildMatch</Text>
						<Text style={invoicePdfStylesheet.dateLabel}>
							Platform Verified
						</Text>
						<Text style={invoicePdfStylesheet.dateLabel}>{shortRef}</Text>
						<Text style={invoicePdfStylesheet.dateValue}>{formattedDate}</Text>
					</View>
				</View>

				<View style={invoicePdfStylesheet.divider} />

				<SectionHeader title="1. FROM (REFUND RECIPIENT)" />
				{builder ? (
					<>
						<FieldPair label="Company" value={builder.company_name || "—"} />
						<FieldPair label="Contact" value={builder.full_name || "—"} />
						<FieldPair label="ABN" value={builder.abn || "—"} />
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

				<SectionHeader title="2. TO (ORIGINAL PAYEE)" />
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
				<FieldPair label="Refund for" value={descLine} />
				{reason && <FieldPair label="Reason" value={reason} />}

				<SectionHeader title="4. AMOUNT" />
				<View style={invoicePdfStylesheet.totalsBlock}>
					<View style={invoicePdfStylesheet.totalsDivider} />
					<View style={invoicePdfStylesheet.totalRow}>
						<Text style={invoicePdfStylesheet.totalLabel}>Refund amount</Text>
						<Text style={invoicePdfStylesheet.totalValue}>
							{formatCurrency(amountDollars)}
						</Text>
					</View>
				</View>
			</Page>
		</Document>
	);
}

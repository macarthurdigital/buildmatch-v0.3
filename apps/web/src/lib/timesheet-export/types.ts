/**
 * Types for timesheet export PDF generation.
 * Keeps the PDF lib pure (no Supabase/DB types).
 */

export interface TimesheetExportWorkerDetail {
	id?: string;
	rate: number;
	hours: number;
}

export interface TimesheetExportMaterialItem {
	description: string;
	amount: number;
}

export interface TimesheetExportLog {
	work_date: string;
	description: string | null;
	hours_worked: number;
	workers_count?: number;
	total_amount?: number | null;
	worker_details?: TimesheetExportWorkerDetail[] | null;
	material_items?: TimesheetExportMaterialItem[] | null;
	materials_margin_applied?: number | null;
}

export interface TimesheetExportAttachment {
	url: string;
	label?: string;
}

export interface BuildTimesheetExportPdfParams {
	title: string;
	subtitle?: string | null;
	timeLogs: TimesheetExportLog[];
	attachmentUrls: TimesheetExportAttachment[];
	/** Optional letterhead (matches ExternalInvoicePDF) */
	issuerCompanyName?: string | null;
	issuerAbn?: string | null;
	issuerAddress?: string | null;
	/** If true, line amounts are GST-inclusive (default true). */
	gstIncluded?: boolean;
}

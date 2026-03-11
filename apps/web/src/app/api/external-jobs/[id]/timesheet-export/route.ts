/**
 * POST /api/external-jobs/[id]/timesheet-export
 *
 * Builds a PDF with timesheet summary (for date range) and appended receipts/attachments,
 * uploads to external-job-files storage, returns signed download URL.
 *
 * Auth: Bearer token, subcontractor only. Job must be owned by profile (or sub-company).
 * Body: { dateFrom: string (ISO date), dateTo: string (ISO date) }
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { buildTimesheetExportPdf } from "@/lib/timesheet-export/build-timesheet-export-pdf";
import { getStoragePathFromValue } from "@/lib/timesheet-export/resolve-storage-path";
import type {
	TimesheetExportAttachment,
	TimesheetExportLog,
} from "@/lib/timesheet-export/types";
import { getExternalJobAndAssertOwnership } from "../../lib/get-job";

const EXTERNAL_BUCKET = "external-job-files";
const SIGNED_URL_EXPIRY_SEC = 3600;

export async function POST(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const { id: externalJobId } = await params;
		if (!externalJobId) {
			return NextResponse.json({ error: "Job ID required" }, { status: 400 });
		}

		const job = await getExternalJobAndAssertOwnership(
			admin,
			externalJobId,
			profile.id,
		);

		const body = await req.json().catch(() => ({}));
		const { dateFrom, dateTo } = body as { dateFrom?: string; dateTo?: string };

		const fromDate = dateFrom ? new Date(dateFrom) : null;
		const toDate = dateTo ? new Date(dateTo) : null;
		if (
			!fromDate ||
			!toDate ||
			Number.isNaN(fromDate.getTime()) ||
			Number.isNaN(toDate.getTime())
		) {
			return NextResponse.json(
				{ error: "Valid dateFrom and dateTo (ISO date strings) required" },
				{ status: 400 },
			);
		}
		if (fromDate > toDate) {
			return NextResponse.json(
				{ error: "dateFrom must be before or equal to dateTo" },
				{ status: 400 },
			);
		}

		const fromStr = fromDate.toISOString().slice(0, 10);
		const toStr = toDate.toISOString().slice(0, 10);

		const { data: logs, error: logsError } = await admin
			.from("external_time_logs")
			.select("*")
			.eq("external_job_id", externalJobId)
			.gte("work_date", fromStr)
			.lte("work_date", toStr)
			.order("work_date", { ascending: true });

		if (logsError) {
			console.error(
				"[external-timesheet-export] external_time_logs fetch:",
				logsError,
			);
			return NextResponse.json(
				{ error: "Failed to load timesheets" },
				{ status: 500 },
			);
		}
		if (!logs || logs.length === 0) {
			return NextResponse.json(
				{ error: "No time logs in the selected date range" },
				{ status: 400 },
			);
		}

		const timeLogIds = logs.map((log) => String(log.id));
		const { data: receiptDocs, error: receiptDocsError } = await admin
			.from("external_job_documents")
			.select("id, external_time_log_id, url, name, created_at")
			.eq("external_job_id", externalJobId)
			.eq("category", "receipt")
			.in("external_time_log_id", timeLogIds)
			.order("created_at", { ascending: true });

		if (receiptDocsError) {
			console.error(
				"[external-timesheet-export] external_job_documents fetch:",
				receiptDocsError,
			);
			return NextResponse.json(
				{ error: "Failed to load linked receipts" },
				{ status: 500 },
			);
		}

		const linkedReceiptUrls = new Set(
			(receiptDocs ?? [])
				.map((doc) => doc.url)
				.filter((url): url is string => !!url),
		);
		const receiptDocsByTimeLogId = new Map<
			string,
			Array<{
				id: string;
				external_time_log_id: string | null;
				url: string;
				name: string;
			}>
		>();
		for (const doc of receiptDocs ?? []) {
			if (!doc.external_time_log_id) continue;
			const existing =
				receiptDocsByTimeLogId.get(doc.external_time_log_id) ?? [];
			existing.push(doc);
			receiptDocsByTimeLogId.set(doc.external_time_log_id, existing);
		}

		const attachmentUrls: TimesheetExportAttachment[] = [];
		for (const log of logs as Array<{
			id: string;
			timesheet_url?: string | null;
			attachment_urls?: string[] | null;
		}>) {
			if (log.timesheet_url) {
				const { bucket, path } = getStoragePathFromValue(
					log.timesheet_url,
					EXTERNAL_BUCKET,
				);
				if (path) {
					const { data: signed } = await admin.storage
						.from(bucket)
						.createSignedUrl(path, SIGNED_URL_EXPIRY_SEC);
					if (signed?.signedUrl)
						attachmentUrls.push({ url: signed.signedUrl, label: "Timesheet" });
				}
			}
			const linkedReceipts = receiptDocsByTimeLogId.get(log.id) ?? [];
			for (const receipt of linkedReceipts) {
				const { bucket, path } = getStoragePathFromValue(
					receipt.url,
					EXTERNAL_BUCKET,
				);
				if (path) {
					const { data: signed } = await admin.storage
						.from(bucket)
						.createSignedUrl(path, SIGNED_URL_EXPIRY_SEC);
					if (signed?.signedUrl) {
						attachmentUrls.push({
							url: signed.signedUrl,
							label: receipt.name || "Receipt",
						});
					}
				}
			}
			const atts = Array.isArray(log.attachment_urls)
				? log.attachment_urls
				: [];
			for (let i = 0; i < atts.length; i++) {
				if (linkedReceiptUrls.has(atts[i])) continue;
				const { bucket, path } = getStoragePathFromValue(
					atts[i],
					EXTERNAL_BUCKET,
				);
				if (path) {
					const { data: signed } = await admin.storage
						.from(bucket)
						.createSignedUrl(path, SIGNED_URL_EXPIRY_SEC);
					if (signed?.signedUrl)
						attachmentUrls.push({
							url: signed.signedUrl,
							label: `Receipt ${i + 1}`,
						});
				}
			}
		}

		const timeLogs: TimesheetExportLog[] = logs.map(
			(l: Record<string, unknown>) => ({
				work_date: String(l.work_date),
				description: l.description != null ? String(l.description) : null,
				hours_worked: Number(l.hours_worked) || 0,
				workers_count:
					l.workers_count != null ? Number(l.workers_count) : undefined,
				total_amount: l.total_amount != null ? Number(l.total_amount) : null,
				worker_details: Array.isArray(l.worker_details)
					? (l.worker_details as TimesheetExportLog["worker_details"])
					: null,
				material_items: Array.isArray(l.material_items)
					? (l.material_items as TimesheetExportLog["material_items"])
					: null,
				materials_margin_applied:
					l.materials_margin_applied != null
						? Number(l.materials_margin_applied)
						: null,
			}),
		);

		const subtitle = job.client_name
			? `Client: ${job.client_name} • Period: ${fromStr} to ${toStr}`
			: `Period: ${fromStr} to ${toStr}`;

		const pdfBytes = await buildTimesheetExportPdf({
			title: `Timesheet – ${job.title}`,
			subtitle,
			timeLogs,
			attachmentUrls,
		});

		const storagePath = `${profile.id}/timesheet-exports/${externalJobId}-${Date.now()}.pdf`;
		const { error: uploadError } = await admin.storage
			.from(EXTERNAL_BUCKET)
			.upload(storagePath, pdfBytes, {
				contentType: "application/pdf",
				upsert: true,
			});

		if (uploadError) {
			console.error("[external-timesheet-export] upload:", uploadError);
			return NextResponse.json(
				{ error: "Failed to save export" },
				{ status: 500 },
			);
		}

		const { data: urlData, error: urlError } = await admin.storage
			.from(EXTERNAL_BUCKET)
			.createSignedUrl(storagePath, SIGNED_URL_EXPIRY_SEC);

		if (urlError) {
			return NextResponse.json(
				{ error: "Failed to create download link" },
				{ status: 500 },
			);
		}

		const pdfName = `Timesheet-${job.title.replace(/[^a-zA-Z0-9-]/g, "-")}-${fromStr}-to-${toStr}.pdf`;

		return NextResponse.json({
			pdfUrl: urlData.signedUrl,
			pdfName,
		});
	} catch (err: unknown) {
		if (err instanceof NextResponse) return err;
		if (err && typeof err === "object" && "status" in err) {
			throw err;
		}
		console.error("[external-timesheet-export]", err);
		return NextResponse.json(
			{
				error: "Failed to generate timesheet export",
				details: err instanceof Error ? err.message : "",
			},
			{ status: 500 },
		);
	}
}

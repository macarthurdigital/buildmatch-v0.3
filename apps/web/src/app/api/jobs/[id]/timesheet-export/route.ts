/**
 * POST /api/jobs/[id]/timesheet-export
 *
 * Builds a PDF with timesheet summary (for date range) and appended receipts/attachments,
 * uploads to project-invoices storage, returns signed download URL.
 *
 * Auth: Bearer token, builder only. Job must belong to builder.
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

const SWMS_BUCKET = "swms-documents";
const EXPORT_BUCKET = "project-invoices";
const SIGNED_URL_EXPIRY_SEC = 3600;

export async function POST(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const { id: jobId } = await params;
		if (!jobId) {
			return NextResponse.json({ error: "Job ID required" }, { status: 400 });
		}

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

		const { data: job, error: jobError } = await admin
			.from("jobs")
			.select("id, title, project_id, builder_id")
			.eq("id", jobId)
			.single();

		if (jobError || !job) {
			return NextResponse.json({ error: "Job not found" }, { status: 404 });
		}
		if (job.builder_id !== profile.id) {
			return NextResponse.json({ error: "Forbidden" }, { status: 403 });
		}

		const projectId = job.project_id;
		if (!projectId) {
			return NextResponse.json(
				{ error: "Job is not linked to a project" },
				{ status: 400 },
			);
		}

		const { data: logs, error: logsError } = await admin
			.from("time_logs")
			.select("*")
			.eq("job_id", jobId)
			.gte("work_date", fromStr)
			.lte("work_date", toStr)
			.order("work_date", { ascending: true });

		if (logsError) {
			console.error("[timesheet-export] time_logs fetch:", logsError);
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

		const attachmentUrls: TimesheetExportAttachment[] = [];
		for (const log of logs as Array<{
			timesheet_url?: string | null;
			attachments?: string[] | null;
		}>) {
			if (log.timesheet_url) {
				const { bucket, path } = getStoragePathFromValue(
					log.timesheet_url,
					SWMS_BUCKET,
				);
				if (path) {
					const { data: signed } = await admin.storage
						.from(bucket)
						.createSignedUrl(path, SIGNED_URL_EXPIRY_SEC);
					if (signed?.signedUrl)
						attachmentUrls.push({ url: signed.signedUrl, label: "Timesheet" });
				}
			}
			const atts = Array.isArray(log.attachments) ? log.attachments : [];
			for (let i = 0; i < atts.length; i++) {
				const { bucket, path } = getStoragePathFromValue(atts[i], SWMS_BUCKET);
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

		const pdfBytes = await buildTimesheetExportPdf({
			title: `Timesheet – ${job.title}`,
			subtitle: projectId ? `Period: ${fromStr} to ${toStr}` : null,
			timeLogs,
			attachmentUrls,
		});

		const storagePath = `${projectId}/timesheet-exports/${jobId}-${Date.now()}.pdf`;
		const { error: uploadError } = await admin.storage
			.from(EXPORT_BUCKET)
			.upload(storagePath, pdfBytes, {
				contentType: "application/pdf",
				upsert: true,
			});

		if (uploadError) {
			console.error("[timesheet-export] upload:", uploadError);
			return NextResponse.json(
				{ error: "Failed to save export" },
				{ status: 500 },
			);
		}

		const { data: urlData, error: urlError } = await admin.storage
			.from(EXPORT_BUCKET)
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
		if (err && typeof err === "object" && "status" in err) {
			throw err;
		}
		console.error("[timesheet-export]", err);
		return NextResponse.json(
			{
				error: "Failed to generate timesheet export",
				details: err instanceof Error ? err.message : "",
			},
			{ status: 500 },
		);
	}
}

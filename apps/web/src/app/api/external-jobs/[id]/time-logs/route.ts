/**
 * GET /api/external-jobs/[id]/time-logs – List time logs for the job.
 * POST /api/external-jobs/[id]/time-logs – Create a time log (subcontractor, job owner).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import {
	calculateLabourTotal,
	calculateTimeLogTotal,
	calculateWorkerHours,
	parseMaterialItems,
	parseWorkerDetails,
	sanitizeMarginPercent,
} from "@/lib/time-log-types";
import { getExternalJobAndAssertOwnership } from "../../lib/get-job";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { data: logs, error } = await admin
			.from("external_time_logs")
			.select("*")
			.eq("external_job_id", id)
			.order("work_date", { ascending: false });

		if (error) {
			console.error("Error listing external time logs:", error);
			return NextResponse.json(
				{ error: "Failed to list time logs" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ time_logs: logs ?? [] });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/external-jobs/[id]/time-logs error:", e);
		return NextResponse.json(
			{ error: "Failed to list time logs" },
			{ status: 500 },
		);
	}
}

export async function POST(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const body = await req.json().catch(() => ({}));
		const workDate = body?.work_date;
		if (!workDate || typeof workDate !== "string") {
			return NextResponse.json(
				{ error: "work_date is required (YYYY-MM-DD)" },
				{ status: 400 },
			);
		}

		const workerDetails = parseWorkerDetails(body.worker_details);
		const materialItems = parseMaterialItems(body.material_items);
		const materialsMarginApplied = sanitizeMarginPercent(
			body.materials_margin_applied,
		);
		const hasBreakdown = workerDetails.length > 0 || materialItems.length > 0;
		const hoursWorked =
			workerDetails.length > 0
				? calculateWorkerHours(workerDetails)
				: typeof body.hours_worked === "number" &&
						Number.isFinite(body.hours_worked)
					? body.hours_worked
					: 0;
		const workersCount =
			workerDetails.length > 0
				? workerDetails.length
				: typeof body.workers_count === "number"
					? body.workers_count
					: 1;
		const totalAmount = hasBreakdown
			? calculateTimeLogTotal({
					labourTotal: calculateLabourTotal(workerDetails),
					materialItems,
					materialsMarginApplied,
				})
			: typeof body.total_amount === "number" &&
					Number.isFinite(body.total_amount)
				? body.total_amount
				: null;
		const insert = {
			external_job_id: id,
			subcontractor_id: profile.id,
			work_date: workDate,
			hours_worked: hoursWorked,
			workers_count: workersCount,
			total_amount: totalAmount,
			description:
				typeof body.description === "string" ? body.description : null,
			worker_details: workerDetails,
			material_items: materialItems,
			materials_margin_applied: materialsMarginApplied,
			timesheet_url:
				typeof body.timesheet_url === "string" ? body.timesheet_url : null,
			attachment_urls: Array.isArray(body.attachment_urls)
				? body.attachment_urls
				: [],
		};

		const { data: log, error } = await admin
			.from("external_time_logs")
			.insert(insert)
			.select()
			.single();

		if (error) {
			console.error("Error creating external time log:", error);
			return NextResponse.json(
				{ error: "Failed to create time log" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ time_log: log });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/external-jobs/[id]/time-logs error:", e);
		return NextResponse.json(
			{ error: "Failed to create time log" },
			{ status: 500 },
		);
	}
}

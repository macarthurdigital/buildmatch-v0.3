/**
 * PATCH /api/external-jobs/[id]/time-logs/[logId] – Update a time log.
 * DELETE /api/external-jobs/[id]/time-logs/[logId] – Delete a time log.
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
import { getExternalJobAndAssertOwnership } from "../../../lib/get-job";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; logId: string }> },
) {
	try {
		const { id, logId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { data: existing } = await admin
			.from("external_time_logs")
			.select(
				"id, worker_details, material_items, materials_margin_applied, total_amount, hours_worked, workers_count",
			)
			.eq("id", logId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id)
			.maybeSingle();

		if (!existing) {
			return NextResponse.json(
				{ error: "Time log not found" },
				{ status: 404 },
			);
		}

		const body = await req.json().catch(() => ({}));
		const update: Record<string, unknown> = {};
		const allowed = [
			"work_date",
			"hours_worked",
			"workers_count",
			"total_amount",
			"description",
			"worker_details",
			"material_items",
			"materials_margin_applied",
			"timesheet_url",
			"attachment_urls",
		] as const;
		for (const key of allowed) {
			if (body[key] === undefined) continue;
			if (
				key === "work_date" ||
				key === "description" ||
				key === "timesheet_url"
			) {
				update[key] = body[key] != null ? String(body[key]) : null;
			} else if (
				key === "hours_worked" ||
				key === "total_amount" ||
				key === "materials_margin_applied"
			) {
				update[key] =
					typeof body[key] === "number" && Number.isFinite(body[key])
						? body[key]
						: null;
			} else if (key === "workers_count") {
				update[key] = typeof body[key] === "number" ? body[key] : 1;
			} else if (key === "worker_details" || key === "material_items") {
				update[key] = Array.isArray(body[key]) ? body[key] : [];
			} else if (key === "attachment_urls") {
				update[key] = Array.isArray(body[key]) ? body[key] : [];
			}
		}
		const shouldRecalculateDerivedFields = [
			"worker_details",
			"material_items",
			"materials_margin_applied",
			"hours_worked",
			"workers_count",
			"total_amount",
		].some((key) => body[key] !== undefined);
		if (shouldRecalculateDerivedFields) {
			const workerDetails = parseWorkerDetails(
				body.worker_details !== undefined
					? body.worker_details
					: existing.worker_details,
			);
			const materialItems = parseMaterialItems(
				body.material_items !== undefined
					? body.material_items
					: existing.material_items,
			);
			const materialsMarginApplied = sanitizeMarginPercent(
				body.materials_margin_applied !== undefined
					? body.materials_margin_applied
					: existing.materials_margin_applied,
			);
			const hasBreakdown = workerDetails.length > 0 || materialItems.length > 0;
			const fallbackHoursWorked =
				typeof (body.hours_worked ?? existing.hours_worked) === "number" &&
				Number.isFinite(body.hours_worked ?? existing.hours_worked)
					? Number(body.hours_worked ?? existing.hours_worked)
					: 0;
			const fallbackWorkersCount =
				typeof (body.workers_count ?? existing.workers_count) === "number"
					? Number(body.workers_count ?? existing.workers_count)
					: 1;
			const fallbackTotalAmount =
				typeof (body.total_amount ?? existing.total_amount) === "number" &&
				Number.isFinite(body.total_amount ?? existing.total_amount)
					? Number(body.total_amount ?? existing.total_amount)
					: null;

			update.worker_details = workerDetails;
			update.material_items = materialItems;
			update.materials_margin_applied = materialsMarginApplied;
			update.hours_worked =
				workerDetails.length > 0
					? calculateWorkerHours(workerDetails)
					: fallbackHoursWorked;
			update.workers_count =
				workerDetails.length > 0 ? workerDetails.length : fallbackWorkersCount;
			update.total_amount = hasBreakdown
				? calculateTimeLogTotal({
						labourTotal: calculateLabourTotal(workerDetails),
						materialItems,
						materialsMarginApplied,
					})
				: fallbackTotalAmount;
		}
		if (Object.keys(update).length === 0) {
			return NextResponse.json(
				{ error: "No fields to update" },
				{ status: 400 },
			);
		}

		const { data: log, error } = await admin
			.from("external_time_logs")
			.update(update)
			.eq("id", logId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id)
			.select()
			.single();

		if (error) {
			console.error("Error updating external time log:", error);
			return NextResponse.json(
				{ error: "Failed to update time log" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ time_log: log });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH /api/external-jobs/[id]/time-logs/[logId] error:", e);
		return NextResponse.json(
			{ error: "Failed to update time log" },
			{ status: 500 },
		);
	}
}

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; logId: string }> },
) {
	try {
		const { id, logId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { error } = await admin
			.from("external_time_logs")
			.delete()
			.eq("id", logId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id);

		if (error) {
			console.error("Error deleting external time log:", error);
			return NextResponse.json(
				{ error: "Failed to delete time log" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("DELETE /api/external-jobs/[id]/time-logs/[logId] error:", e);
		return NextResponse.json(
			{ error: "Failed to delete time log" },
			{ status: 500 },
		);
	}
}

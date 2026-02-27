/**
 * PATCH /api/external-jobs/[id]/time-logs/[logId] – Update a time log.
 * DELETE /api/external-jobs/[id]/time-logs/[logId] – Delete a time log.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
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
			.select("id")
			.eq("id", logId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id)
			.maybeSingle();

		if (!existing) {
			return NextResponse.json({ error: "Time log not found" }, { status: 404 });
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
			if (key === "work_date" || key === "description" || key === "timesheet_url") {
				update[key] = body[key] != null ? String(body[key]) : null;
			} else if (key === "hours_worked" || key === "total_amount" || key === "materials_margin_applied") {
				update[key] = typeof body[key] === "number" && Number.isFinite(body[key]) ? body[key] : null;
			} else if (key === "workers_count") {
				update[key] = typeof body[key] === "number" ? body[key] : 1;
			} else if (key === "worker_details" || key === "material_items") {
				update[key] = Array.isArray(body[key]) ? body[key] : [];
			} else if (key === "attachment_urls") {
				update[key] = Array.isArray(body[key]) ? body[key] : [];
			}
		}
		if (Object.keys(update).length === 0) {
			return NextResponse.json({ error: "No fields to update" }, { status: 400 });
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

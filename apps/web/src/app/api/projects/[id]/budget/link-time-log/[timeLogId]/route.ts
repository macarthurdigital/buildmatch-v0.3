/**
 * PATCH /api/projects/[id]/budget/link-time-log/[timeLogId]
 * Set budget_item_id on a time log (for "link to budget item").
 * Time log must belong to a job in this project.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getProjectAndAssertBudgetAccess } from "../../lib/assert-budget-access";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; timeLogId: string }> },
) {
	try {
		const { id: projectId, timeLogId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});
		await getProjectAndAssertBudgetAccess(admin, projectId, profile);

		const body = await req.json().catch(() => ({}));
		const budget_item_id =
			body.budget_item_id === null || body.budget_item_id === ""
				? null
				: typeof body.budget_item_id === "string"
					? body.budget_item_id
					: null;
		if (budget_item_id !== null) {
			const { data: item } = await admin
				.from("project_budget_items")
				.select("id")
				.eq("id", budget_item_id)
				.eq("project_id", projectId)
				.maybeSingle();
			if (!item) {
				return NextResponse.json(
					{ error: "Budget item not found or does not belong to this project" },
					{ status: 400 },
				);
			}
		}

		const { data: log } = await admin
			.from("time_logs")
			.select("id, job_id")
			.eq("id", timeLogId)
			.maybeSingle();
		if (!log) {
			return NextResponse.json(
				{ error: "Time log not found" },
				{ status: 404 },
			);
		}
		const { data: job } = await admin
			.from("jobs")
			.select("project_id")
			.eq("id", (log as { job_id: string }).job_id)
			.maybeSingle();
		if (
			!job ||
			(job as { project_id: string | null }).project_id !== projectId
		) {
			return NextResponse.json(
				{ error: "Time log does not belong to this project" },
				{ status: 403 },
			);
		}

		const { data: updated, error } = await admin
			.from("time_logs")
			.update({ budget_item_id })
			.eq("id", timeLogId)
			.select("id, budget_item_id")
			.single();

		if (error) {
			console.error("Error linking time log to budget item:", error);
			return NextResponse.json(
				{ error: "Failed to update time log" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ time_log: updated });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH link-time-log error:", e);
		return NextResponse.json(
			{ error: "Failed to update time log" },
			{ status: 500 },
		);
	}
}

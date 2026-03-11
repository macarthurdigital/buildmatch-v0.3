/**
 * PATCH /api/projects/[id]/budget/jobs/[jobId]
 * Set default_budget_item_id on a job (for job-level budget mapping).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getProjectAndAssertBudgetAccess } from "../../lib/assert-budget-access";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; jobId: string }> },
) {
	try {
		const { id: projectId, jobId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});
		await getProjectAndAssertBudgetAccess(admin, projectId, profile);

		const body = await req.json().catch(() => ({}));
		const default_budget_item_id =
			body.default_budget_item_id === null || body.default_budget_item_id === ""
				? null
				: typeof body.default_budget_item_id === "string"
					? body.default_budget_item_id
					: null;
		if (default_budget_item_id !== null) {
			const { data: item } = await admin
				.from("project_budget_items")
				.select("id")
				.eq("id", default_budget_item_id)
				.eq("project_id", projectId)
				.maybeSingle();
			if (!item) {
				return NextResponse.json(
					{ error: "Budget item not found or does not belong to this project" },
					{ status: 400 },
				);
			}
		}

		const { data: job } = await admin
			.from("jobs")
			.select("id, project_id")
			.eq("id", jobId)
			.maybeSingle();
		if (
			!job ||
			(job as { project_id: string | null }).project_id !== projectId
		) {
			return NextResponse.json(
				{ error: "Job does not belong to this project" },
				{ status: 403 },
			);
		}

		const { data: updated, error } = await admin
			.from("jobs")
			.update({ default_budget_item_id })
			.eq("id", jobId)
			.select("id, default_budget_item_id")
			.single();

		if (error) {
			console.error("Error updating job default budget item:", error);
			return NextResponse.json(
				{ error: "Failed to update job" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ job: updated });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH budget jobs jobId error:", e);
		return NextResponse.json(
			{ error: "Failed to update job" },
			{ status: 500 },
		);
	}
}

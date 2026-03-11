/**
 * PATCH /api/projects/[id]/budget/link-milestone/[milestoneId]
 * Set budget_item_id on a job milestone (for "link to budget item").
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getProjectAndAssertBudgetAccess } from "../../lib/assert-budget-access";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; milestoneId: string }> },
) {
	try {
		const { id: projectId, milestoneId } = await params;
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

		// Milestone must belong to a job in this project
		const { data: milestone } = await admin
			.from("job_milestones")
			.select("id, job_id")
			.eq("id", milestoneId)
			.maybeSingle();
		if (!milestone) {
			return NextResponse.json(
				{ error: "Milestone not found" },
				{ status: 404 },
			);
		}
		const { data: job } = await admin
			.from("jobs")
			.select("project_id")
			.eq("id", (milestone as { job_id: string }).job_id)
			.maybeSingle();
		if (
			!job ||
			(job as { project_id: string | null }).project_id !== projectId
		) {
			return NextResponse.json(
				{ error: "Milestone does not belong to this project" },
				{ status: 403 },
			);
		}

		const { data: updated, error } = await admin
			.from("job_milestones")
			.update({ budget_item_id })
			.eq("id", milestoneId)
			.select("id, budget_item_id")
			.single();

		if (error) {
			console.error("Error linking milestone to budget item:", error);
			return NextResponse.json(
				{ error: "Failed to update milestone" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ milestone: updated });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH link-milestone error:", e);
		return NextResponse.json(
			{ error: "Failed to update milestone" },
			{ status: 500 },
		);
	}
}

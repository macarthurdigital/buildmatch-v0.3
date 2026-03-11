/**
 * GET /api/projects/[id]/budget/summary – total budget for report generation.
 * Uses same rule as Budget tab: project budget if set, else sum of budget line items.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getProjectAndAssertBudgetAccess } from "../lib/assert-budget-access";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id: projectId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});
		await getProjectAndAssertBudgetAccess(admin, projectId, profile);

		const { data: project, error: projectError } = await admin
			.from("builder_projects")
			.select("budget")
			.eq("id", projectId)
			.single();

		if (projectError || !project) {
			return NextResponse.json({ totalBudget: 0 });
		}

		const projectBudget =
			project.budget != null && Number.isFinite(Number(project.budget))
				? Number(project.budget)
				: null;

		const { data: items, error: itemsError } = await admin
			.from("project_budget_items")
			.select("budgeted_amount")
			.eq("project_id", projectId);

		if (itemsError) {
			return NextResponse.json({ totalBudget: 0 });
		}

		const totalAllocated = (items ?? []).reduce(
			(s, i) =>
				s + Number((i as { budgeted_amount: number }).budgeted_amount ?? 0),
			0,
		);
		const totalBudget =
			projectBudget != null && projectBudget > 0
				? projectBudget
				: totalAllocated;

		return NextResponse.json({ totalBudget });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/projects/[id]/budget/summary error:", e);
		return NextResponse.json(
			{ error: "Failed to load budget summary" },
			{ status: 500 },
		);
	}
}

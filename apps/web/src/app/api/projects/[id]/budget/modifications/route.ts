/**
 * GET /api/projects/[id]/budget/modifications – list modification history
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import type { ProjectBudgetModification } from "@/lib/types";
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

		const { data, error } = await admin
			.from("project_budget_modifications")
			.select("*")
			.eq("project_id", projectId)
			.order("created_at", { ascending: false })
			.limit(5000);

		if (error) {
			console.error("Error listing budget modifications:", error);
			return NextResponse.json(
				{ error: "Failed to list modifications" },
				{ status: 500 },
			);
		}
		return NextResponse.json({
			modifications: (data ?? []) as ProjectBudgetModification[],
		});
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/projects/[id]/budget/modifications error:", e);
		return NextResponse.json(
			{ error: "Failed to list modifications" },
			{ status: 500 },
		);
	}
}

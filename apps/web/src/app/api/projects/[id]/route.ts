/**
 * PATCH /api/projects/[id] – update project fields (e.g. budget).
 * Uses same access as budget: project builder or site manager with manage_budgeting.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getProjectAndAssertBudgetAccess } from "./budget/lib/assert-budget-access";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id: projectId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});
		await getProjectAndAssertBudgetAccess(admin, projectId, profile);

		const body = await req.json().catch(() => ({}));
		const budgetRaw = body.budget;
		let budget: number | null = null;
		if (budgetRaw !== null && budgetRaw !== undefined) {
			if (
				typeof budgetRaw === "number" &&
				Number.isFinite(budgetRaw) &&
				budgetRaw >= 0
			) {
				budget = budgetRaw;
			} else if (typeof budgetRaw === "string" && budgetRaw.trim() !== "") {
				const n = Number(budgetRaw.replace(/,/g, "").trim());
				if (Number.isFinite(n) && n >= 0) budget = n;
			}
		}
		// Reject invalid values (e.g. negative or NaN from string)
		if (
			Object.hasOwn(body, "budget") &&
			budget === null &&
			budgetRaw !== null &&
			budgetRaw !== undefined &&
			budgetRaw !== ""
		) {
			return NextResponse.json(
				{ error: "budget must be a non-negative number or null" },
				{ status: 400 },
			);
		}

		const { data, error } = await admin
			.from("builder_projects")
			.update({
				budget: budget,
				updated_at: new Date().toISOString(),
			})
			.eq("id", projectId)
			.select("id, budget, updated_at")
			.single();

		if (error) {
			console.error("PATCH /api/projects/[id] error:", error);
			return NextResponse.json(
				{ error: "Failed to update project" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ project: data });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH /api/projects/[id] error:", e);
		return NextResponse.json(
			{ error: "Failed to update project" },
			{ status: 500 },
		);
	}
}

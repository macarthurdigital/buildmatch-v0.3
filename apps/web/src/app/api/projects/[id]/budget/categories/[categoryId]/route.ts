/**
 * PATCH /api/projects/[id]/budget/categories/[categoryId] – update category
 * DELETE /api/projects/[id]/budget/categories/[categoryId] – delete category
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import type { ProjectBudgetCategory } from "@/lib/types";
import { getProjectAndAssertBudgetAccess } from "../../lib/assert-budget-access";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; categoryId: string }> },
) {
	try {
		const { id: projectId, categoryId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});
		await getProjectAndAssertBudgetAccess(admin, projectId, profile);

		const body = await req.json().catch(() => ({}));
		const updates: Record<string, unknown> = {};
		if (typeof body.name === "string") updates.name = body.name.trim();
		if (
			typeof body.sort_order === "number" &&
			Number.isFinite(body.sort_order)
		) {
			updates.sort_order = body.sort_order;
		}
		if (Object.keys(updates).length === 0) {
			return NextResponse.json(
				{ error: "No valid fields to update" },
				{ status: 400 },
			);
		}

		const { data, error } = await admin
			.from("project_budget_categories")
			.update(updates)
			.eq("id", categoryId)
			.eq("project_id", projectId)
			.select()
			.single();

		if (error) {
			console.error("Error updating budget category:", error);
			return NextResponse.json(
				{ error: "Failed to update category" },
				{ status: 500 },
			);
		}
		if (!data) {
			return NextResponse.json(
				{ error: "Category not found" },
				{ status: 404 },
			);
		}
		return NextResponse.json({ category: data as ProjectBudgetCategory });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH budget categories categoryId error:", e);
		return NextResponse.json(
			{ error: "Failed to update category" },
			{ status: 500 },
		);
	}
}

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; categoryId: string }> },
) {
	try {
		const { id: projectId, categoryId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});
		await getProjectAndAssertBudgetAccess(admin, projectId, profile);

		const { error } = await admin
			.from("project_budget_categories")
			.delete()
			.eq("id", categoryId)
			.eq("project_id", projectId);

		if (error) {
			console.error("Error deleting budget category:", error);
			return NextResponse.json(
				{ error: "Failed to delete category" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ ok: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("DELETE budget category error:", e);
		return NextResponse.json(
			{ error: "Failed to delete category" },
			{ status: 500 },
		);
	}
}

/**
 * PATCH /api/projects/[id]/budget/items/[itemId] – update item
 * Creates a modification record when budgeted_amount changes.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import type { ProjectBudgetItem } from "@/lib/types";
import { getProjectAndAssertBudgetAccess } from "../../lib/assert-budget-access";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; itemId: string }> },
) {
	try {
		const { id: projectId, itemId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});
		await getProjectAndAssertBudgetAccess(admin, projectId, profile);

		const body = await req.json().catch(() => ({}));
		const updates: Record<string, unknown> = {};
		if (typeof body.cost_code === "string") updates.cost_code = body.cost_code;
		if (typeof body.description === "string")
			updates.description = body.description;
		if (typeof body.notes === "string" || body.notes === null)
			updates.notes = body.notes;
		if (
			typeof body.sort_order === "number" &&
			Number.isFinite(body.sort_order)
		) {
			updates.sort_order = body.sort_order;
		}
		if (
			typeof body.budgeted_amount === "number" &&
			Number.isFinite(body.budgeted_amount)
		) {
			updates.budgeted_amount = body.budgeted_amount;
		}
		if (Object.keys(updates).length === 0) {
			return NextResponse.json(
				{ error: "No valid fields to update" },
				{ status: 400 },
			);
		}

		if (updates.budgeted_amount !== undefined) {
			const { data: existing } = await admin
				.from("project_budget_items")
				.select("budgeted_amount")
				.eq("id", itemId)
				.eq("project_id", projectId)
				.maybeSingle();
			if (
				existing &&
				(existing as { budgeted_amount: number }).budgeted_amount !==
					updates.budgeted_amount
			) {
				const previous_amount = (existing as { budgeted_amount: number })
					.budgeted_amount;
				const reason =
					typeof body.modification_reason === "string"
						? body.modification_reason
						: null;
				await admin.from("project_budget_modifications").insert({
					item_id: itemId,
					project_id: projectId,
					previous_amount: previous_amount,
					new_amount: updates.budgeted_amount as number,
					reason,
				});
			}
		}

		const { data, error } = await admin
			.from("project_budget_items")
			.update(updates)
			.eq("id", itemId)
			.eq("project_id", projectId)
			.select()
			.single();

		if (error) {
			console.error("Error updating budget item:", error);
			return NextResponse.json(
				{ error: "Failed to update item" },
				{ status: 500 },
			);
		}
		if (!data) {
			return NextResponse.json({ error: "Item not found" }, { status: 404 });
		}
		return NextResponse.json({ item: data as ProjectBudgetItem });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH /api/projects/[id]/budget/items/[itemId] error:", e);
		return NextResponse.json(
			{ error: "Failed to update item" },
			{ status: 500 },
		);
	}
}

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; itemId: string }> },
) {
	try {
		const { id: projectId, itemId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});
		await getProjectAndAssertBudgetAccess(admin, projectId, profile);

		const { error } = await admin
			.from("project_budget_items")
			.delete()
			.eq("id", itemId)
			.eq("project_id", projectId);

		if (error) {
			console.error("Error deleting budget item:", error);
			return NextResponse.json(
				{ error: "Failed to delete item" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ ok: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("DELETE budget item error:", e);
		return NextResponse.json(
			{ error: "Failed to delete item" },
			{ status: 500 },
		);
	}
}

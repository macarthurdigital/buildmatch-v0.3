/**
 * GET /api/projects/[id]/budget/items – list items
 * POST /api/projects/[id]/budget/items – create item
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import type { ProjectBudgetItem } from "@/lib/types";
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
			.from("project_budget_items")
			.select("*")
			.eq("project_id", projectId)
			.order("sort_order", { ascending: true });

		if (error) {
			console.error("Error listing budget items:", error);
			return NextResponse.json(
				{ error: "Failed to list items" },
				{ status: 500 },
			);
		}
		const res = NextResponse.json({
			items: (data ?? []) as ProjectBudgetItem[],
		});
		res.headers.set(
			"Cache-Control",
			"private, max-age=60, stale-while-revalidate=120",
		);
		return res;
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/projects/[id]/budget/items error:", e);
		return NextResponse.json(
			{ error: "Failed to list items" },
			{ status: 500 },
		);
	}
}

export async function POST(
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
		const category_id =
			typeof body.category_id === "string" ? body.category_id : null;
		if (!category_id) {
			return NextResponse.json(
				{ error: "category_id is required" },
				{ status: 400 },
			);
		}
		const { data: cat } = await admin
			.from("project_budget_categories")
			.select("id")
			.eq("id", category_id)
			.eq("project_id", projectId)
			.maybeSingle();
		if (!cat) {
			return NextResponse.json(
				{ error: "Category not found or does not belong to this project" },
				{ status: 400 },
			);
		}

		const cost_code = typeof body.cost_code === "string" ? body.cost_code : "";
		const description =
			typeof body.description === "string" ? body.description : "";
		const budgeted_amount =
			typeof body.budgeted_amount === "number" &&
			Number.isFinite(body.budgeted_amount)
				? body.budgeted_amount
				: 0;
		const notes = typeof body.notes === "string" ? body.notes : null;
		const sort_order =
			typeof body.sort_order === "number" && Number.isFinite(body.sort_order)
				? body.sort_order
				: 0;

		const { data, error } = await admin
			.from("project_budget_items")
			.insert({
				category_id,
				project_id: projectId,
				cost_code,
				description,
				budgeted_amount,
				notes,
				sort_order,
			})
			.select()
			.single();

		if (error) {
			console.error("Error creating budget item:", error);
			return NextResponse.json(
				{ error: "Failed to create item" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ item: data as ProjectBudgetItem });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/projects/[id]/budget/items error:", e);
		return NextResponse.json(
			{ error: "Failed to create item" },
			{ status: 500 },
		);
	}
}

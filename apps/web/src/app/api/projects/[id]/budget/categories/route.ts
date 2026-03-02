/**
 * GET /api/projects/[id]/budget/categories – list categories
 * POST /api/projects/[id]/budget/categories – create category
 *
 * Cache-Control: GET responses set private, max-age=60, stale-while-revalidate=120
 * for read-only list endpoints to reduce refetches when switching tabs. Do not add
 * to user-specific or highly sensitive data without careful consideration.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getProjectAndAssertBudgetAccess } from "../lib/assert-budget-access";
import type { ProjectBudgetCategory } from "@/lib/types";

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
			.from("project_budget_categories")
			.select("*")
			.eq("project_id", projectId)
			.order("sort_order", { ascending: true });

		if (error) {
			console.error("Error listing budget categories:", error);
			return NextResponse.json(
				{ error: "Failed to list categories" },
				{ status: 500 },
			);
		}
		const res = NextResponse.json({
			categories: (data ?? []) as ProjectBudgetCategory[],
		});
		// Read-only GET: allow short client cache to reduce refetches when switching tabs
		res.headers.set(
			"Cache-Control",
			"private, max-age=60, stale-while-revalidate=120",
		);
		return res;
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/projects/[id]/budget/categories error:", e);
		return NextResponse.json(
			{ error: "Failed to list categories" },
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
		const name = typeof body.name === "string" ? body.name.trim() : "";
		if (!name) {
			return NextResponse.json(
				{ error: "name is required" },
				{ status: 400 },
			);
		}
		const sort_order =
			typeof body.sort_order === "number" && Number.isFinite(body.sort_order)
				? body.sort_order
				: 0;

		const { data, error } = await admin
			.from("project_budget_categories")
			.insert({
				project_id: projectId,
				name,
				sort_order,
			})
			.select()
			.single();

		if (error) {
			console.error("Error creating budget category:", error);
			return NextResponse.json(
				{ error: "Failed to create category" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ category: data as ProjectBudgetCategory });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/projects/[id]/budget/categories error:", e);
		return NextResponse.json(
			{ error: "Failed to create category" },
			{ status: 500 },
		);
	}
}

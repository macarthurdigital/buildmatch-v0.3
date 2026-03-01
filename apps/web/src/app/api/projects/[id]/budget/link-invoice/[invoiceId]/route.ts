/**
 * PATCH /api/projects/[id]/budget/link-invoice/[invoiceId]
 * Set budget_item_id on a project invoice (for "link to budget item").
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getProjectAndAssertBudgetAccess } from "../../lib/assert-budget-access";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; invoiceId: string }> },
) {
	try {
		const { id: projectId, invoiceId } = await params;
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

		const { data, error } = await admin
			.from("project_invoices")
			.update({ budget_item_id })
			.eq("id", invoiceId)
			.eq("project_id", projectId)
			.select("id, budget_item_id")
			.single();

		if (error) {
			console.error("Error linking invoice to budget item:", error);
			return NextResponse.json(
				{ error: "Failed to update invoice" },
				{ status: 500 },
			);
		}
		if (!data) {
			return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
		}
		return NextResponse.json({ invoice: data });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH link-invoice error:", e);
		return NextResponse.json(
			{ error: "Failed to update invoice" },
			{ status: 500 },
		);
	}
}

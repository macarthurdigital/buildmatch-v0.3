/**
 * GET /api/projects/[id]/budget/actuals – computed budget actuals (no RPC).
 * Aggregates project_invoices, job_milestones (paid), time_logs for the project.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import type { BudgetActualsResponse, BudgetItemActual } from "@/lib/types";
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

		// 1. Project invoices (exclude auto-generated to avoid double-count with milestones)
		const { data: allInvoices } = await admin
			.from("project_invoices")
			.select("amount, budget_item_id, file_url")
			.eq("project_id", projectId);
		const invoiceList = (
			(allInvoices ?? []) as {
				amount: number;
				budget_item_id: string | null;
				file_url: string | null;
			}[]
		).filter((inv) => inv.file_url !== "auto-generated");
		const invoiceTotal = invoiceList.reduce(
			(s, r) => s + Number(r.amount ?? 0),
			0,
		);
		const byItemInvoice: Record<string, number> = {};
		for (const r of invoiceList) {
			const id = r.budget_item_id ?? "_unallocated";
			byItemInvoice[id] = (byItemInvoice[id] ?? 0) + Number(r.amount ?? 0);
		}

		// 2. Job milestones (paid) for jobs in this project
		const { data: jobIds } = await admin
			.from("jobs")
			.select("id")
			.eq("project_id", projectId);
		const ids = (jobIds ?? []).map((j: { id: string }) => j.id);
		let milestoneTotal = 0;
		const byItemMilestone: Record<string, number> = {};
		if (ids.length > 0) {
			const { data: milestones } = await admin
				.from("job_milestones")
				.select("amount, budget_item_id")
				.eq("status", "paid")
				.in("job_id", ids);
			const list = (milestones ?? []) as {
				amount: number;
				budget_item_id: string | null;
			}[];
			milestoneTotal = list.reduce((s, r) => s + Number(r.amount ?? 0), 0);
			for (const r of list) {
				const id = r.budget_item_id ?? "_unallocated";
				byItemMilestone[id] =
					(byItemMilestone[id] ?? 0) + Number(r.amount ?? 0);
			}
		}

		// 3. Time logs for jobs in this project (join via job_id)
		let timesheetTotal = 0;
		const byItemTimesheet: Record<string, number> = {};
		if (ids.length > 0) {
			const { data: logs } = await admin
				.from("time_logs")
				.select("total_amount, budget_item_id")
				.in("job_id", ids);
			const list = (logs ?? []) as {
				total_amount: number | null;
				budget_item_id: string | null;
			}[];
			timesheetTotal = list.reduce(
				(s, r) => s + Number(r.total_amount ?? 0),
				0,
			);
			for (const r of list) {
				const id = r.budget_item_id ?? "_unallocated";
				byItemTimesheet[id] =
					(byItemTimesheet[id] ?? 0) + Number(r.total_amount ?? 0);
			}
		}

		// 4. Budget items for this project (to build byBudgetItem)
		const { data: items } = await admin
			.from("project_budget_items")
			.select("id, budgeted_amount")
			.eq("project_id", projectId);
		const itemList = (items ?? []) as { id: string; budgeted_amount: number }[];
		const byBudgetItem: BudgetItemActual[] = itemList.map((item) => {
			const inv = byItemInvoice[item.id] ?? 0;
			const ms = byItemMilestone[item.id] ?? 0;
			const ts = byItemTimesheet[item.id] ?? 0;
			return {
				budget_item_id: item.id,
				budgeted_amount: Number(item.budgeted_amount ?? 0),
				actual_amount: inv + ms + ts,
			};
		});
		// Add unallocated row if any
		const unallocInv = byItemInvoice["_unallocated"] ?? 0;
		const unallocMs = byItemMilestone["_unallocated"] ?? 0;
		const unallocTs = byItemTimesheet["_unallocated"] ?? 0;
		if (unallocInv + unallocMs + unallocTs > 0) {
			byBudgetItem.push({
				budget_item_id: "",
				budgeted_amount: 0,
				actual_amount: unallocInv + unallocMs + unallocTs,
			});
		}

		const response: BudgetActualsResponse = {
			bySource: {
				invoice: invoiceTotal,
				milestone: milestoneTotal,
				timesheet: timesheetTotal,
			},
			byBudgetItem: byBudgetItem,
		};
		return NextResponse.json(response);
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/projects/[id]/budget/actuals error:", e);
		return NextResponse.json(
			{ error: "Failed to load actuals" },
			{ status: 500 },
		);
	}
}

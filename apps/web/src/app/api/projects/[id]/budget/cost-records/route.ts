/**
 * GET /api/projects/[id]/budget/cost-records
 * Returns unified list of invoices, paid milestones, approved time logs for linking to budget items.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import type { BudgetCostRecord } from "@/lib/types";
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

		const { data: jobIds } = await admin
			.from("jobs")
			.select("id, title")
			.eq("project_id", projectId);
		const jobs = (jobIds ?? []) as { id: string; title: string }[];
		const ids = jobs.map((j) => j.id);
		const jobMap = new Map(jobs.map((j) => [j.id, j.title]));
		const records: BudgetCostRecord[] = [];

		// Invoices (exclude auto-generated milestone duplicates)
		const { data: allInvoices } = await admin
			.from("project_invoices")
			.select("id, description, amount, budget_item_id, invoice_date, file_url")
			.eq("project_id", projectId);
		const invoices = (allInvoices ?? []).filter(
			(inv: { file_url?: string | null }) => inv.file_url !== "auto-generated",
		);
		for (const inv of invoices) {
			const row = inv as {
				id: string;
				description: string;
				amount: number;
				budget_item_id: string | null;
				invoice_date: string;
			};
			records.push({
				id: row.id,
				source: "invoice",
				description: row.description ?? "",
				amount: Number(row.amount ?? 0),
				budget_item_id: row.budget_item_id,
				date: row.invoice_date,
			});
		}

		if (ids.length > 0) {
			const { data: milestones } = await admin
				.from("job_milestones")
				.select("id, title, amount, budget_item_id, created_at, job_id")
				.eq("status", "paid")
				.in("job_id", ids);
			for (const m of milestones ?? []) {
				const row = m as {
					id: string;
					title: string;
					amount: number;
					budget_item_id: string | null;
					created_at: string;
					job_id: string;
				};
				const jobTitle = jobMap.get(row.job_id) ?? "";
				records.push({
					id: row.id,
					source: "milestone",
					description: `${jobTitle} – ${row.title}`,
					amount: Number(row.amount ?? 0),
					budget_item_id: row.budget_item_id,
					date: row.created_at,
				});
			}

			const { data: logs } = await admin
				.from("time_logs")
				.select("id, total_amount, budget_item_id, work_date, job_id")
				.in("job_id", ids)
				.eq("status", "approved");
			for (const tl of logs ?? []) {
				const row = tl as {
					id: string;
					total_amount: number | null;
					budget_item_id: string | null;
					work_date: string;
					job_id: string;
				};
				const jobTitle = jobMap.get(row.job_id) ?? "";
				records.push({
					id: row.id,
					source: "timesheet",
					description: `${jobTitle} – Timesheet`,
					amount: Number(row.total_amount ?? 0),
					budget_item_id: row.budget_item_id,
					date: row.work_date,
				});
			}
		}

		// Sort by date desc
		records.sort((a, b) => (b.date > a.date ? 1 : -1));
		return NextResponse.json({ costRecords: records });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/projects/[id]/budget/cost-records error:", e);
		return NextResponse.json(
			{ error: "Failed to load cost records" },
			{ status: 500 },
		);
	}
}

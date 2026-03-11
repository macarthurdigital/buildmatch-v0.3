/**
 * GET /api/external-jobs/[id] – Get one external job with nested time logs, documents, invoices.
 * PATCH /api/external-jobs/[id] – Update external job.
 * DELETE /api/external-jobs/[id] – Delete external job.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getExternalJobAndAssertOwnership } from "../lib/get-job";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { data: job, error: jobError } = await admin
			.from("external_jobs")
			.select("*")
			.eq("id", id)
			.single();

		if (jobError || !job) {
			return NextResponse.json({ error: "Job not found" }, { status: 404 });
		}

		const [timeLogsRes, documentsRes, invoicesRes, diaryRes] =
			await Promise.all([
				admin
					.from("external_time_logs")
					.select("*")
					.eq("external_job_id", id)
					.order("work_date", { ascending: false }),
				admin
					.from("external_job_documents")
					.select("*")
					.eq("external_job_id", id)
					.order("created_at", { ascending: false }),
				admin
					.from("external_invoices")
					.select("*")
					.eq("external_job_id", id)
					.order("created_at", { ascending: false }),
				admin
					.from("external_job_diary_entries")
					.select("*")
					.eq("external_job_id", id)
					.order("entry_date", { ascending: false }),
			]);

		return NextResponse.json({
			job,
			time_logs: timeLogsRes.data ?? [],
			documents: documentsRes.data ?? [],
			invoices: invoicesRes.data ?? [],
			diary_entries: diaryRes.data ?? [],
		});
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/external-jobs/[id] error:", e);
		return NextResponse.json({ error: "Failed to load job" }, { status: 500 });
	}
}

const PATCH_KEYS = [
	"title",
	"client_name",
	"client_company",
	"client_email",
	"client_phone",
	"client_address",
	"trade_type",
	"location",
	"hourly_rate",
	"contract_value",
	"pricing_type",
	"start_date",
	"status",
	"notes",
] as const;

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const body = await req.json().catch(() => ({}));
		const update: Record<string, unknown> = {};
		for (const key of PATCH_KEYS) {
			const v = body[key];
			if (v === undefined) continue;
			if (v === null || (typeof v === "string" && v.length === 0)) {
				update[key] = null;
			} else if (typeof v === "string" || typeof v === "number") {
				update[key] = v;
			}
		}
		if (Object.keys(update).length === 0) {
			return NextResponse.json(
				{ error: "No fields to update" },
				{ status: 400 },
			);
		}

		const { data: job, error } = await admin
			.from("external_jobs")
			.update(update)
			.eq("id", id)
			.eq("subcontractor_id", profile.id)
			.select()
			.single();

		if (error) {
			console.error("Error updating external job:", error);
			return NextResponse.json(
				{ error: "Failed to update job" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ job });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH /api/external-jobs/[id] error:", e);
		return NextResponse.json(
			{ error: "Failed to update job" },
			{ status: 500 },
		);
	}
}

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { error } = await admin
			.from("external_jobs")
			.delete()
			.eq("id", id)
			.eq("subcontractor_id", profile.id);

		if (error) {
			console.error("Error deleting external job:", error);
			return NextResponse.json(
				{ error: "Failed to delete job" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("DELETE /api/external-jobs/[id] error:", e);
		return NextResponse.json(
			{ error: "Failed to delete job" },
			{ status: 500 },
		);
	}
}

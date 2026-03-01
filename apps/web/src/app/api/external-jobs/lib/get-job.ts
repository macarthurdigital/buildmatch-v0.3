/**
 * Helper for external-jobs API routes: load job and enforce ownership.
 * Returns the job or throws NextResponse (404/403).
 */

import NextResponse from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuthenticatedUser } from "@/lib/stripe/auth";

export interface ExternalJobRow {
	id: string;
	subcontractor_id: string;
	title: string;
	client_name: string | null;
	client_company: string | null;
	client_email: string | null;
	client_phone: string | null;
	client_address: string | null;
	trade_type: string | null;
	location: string | null;
	hourly_rate: number | null;
	contract_value: number | null;
	pricing_type: string;
	start_date: string | null;
	status: string;
	notes: string | null;
	created_at: string;
	updated_at: string;
}

export async function getExternalJobAndAssertOwnership(
	admin: SupabaseClient,
	jobId: string,
	profileId: string,
): Promise<ExternalJobRow> {
	const { data: job, error } = await admin
		.from("external_jobs")
		.select("*")
		.eq("id", jobId)
		.maybeSingle();

	if (error) {
		console.error("Error fetching external job:", error);
		throw NextResponse.json(
			{ error: "Failed to load job" },
			{ status: 500 },
		);
	}
	if (!job) {
		throw NextResponse.json({ error: "Job not found" }, { status: 404 });
	}
	const row = job as ExternalJobRow;
	if (row.subcontractor_id === profileId) {
		return row;
	}
	// Allow if profile has an active membership assigned to this external job (sub-company)
	const { data: memberships } = await admin
		.from("sub_company_memberships")
		.select("id")
		.eq("profile_id", profileId)
		.eq("status", "active");
	if (memberships?.length) {
		const membershipIds = memberships.map((m) => m.id);
		const { data: link } = await admin
			.from("sub_company_external_job_assignments")
			.select("id")
			.eq("external_job_id", jobId)
			.in("membership_id", membershipIds)
			.limit(1)
			.maybeSingle();
		if (link) return row;
	}
	throw NextResponse.json({ error: "You do not have access to this job" }, { status: 403 });
}

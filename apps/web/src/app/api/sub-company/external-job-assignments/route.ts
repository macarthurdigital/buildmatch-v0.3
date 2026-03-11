/**
 * GET /api/sub-company/external-job-assignments – List external job assignments for a company.
 * POST /api/sub-company/external-job-assignments – Add external job assignment (admin only).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { assertSubCompanyAdmin, getMySubCompany } from "../lib/helpers";

export async function GET(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const url = new URL(req.url);
		const companyId =
			url.searchParams.get("companyId") ?? url.searchParams.get("company_id");

		let targetCompanyId: string;
		if (companyId) {
			await assertSubCompanyAdmin(admin, companyId, profile.id);
			targetCompanyId = companyId;
		} else {
			const my = await getMySubCompany(admin, profile.id);
			if (!my) {
				return NextResponse.json(
					{ error: "No company found" },
					{ status: 404 },
				);
			}
			targetCompanyId = my.companyId;
		}

		const { data: memberships } = await admin
			.from("sub_company_memberships")
			.select("id")
			.eq("company_id", targetCompanyId)
			.in("status", ["pending", "active"]);

		if (!memberships?.length) {
			return NextResponse.json({ assignments: [] });
		}

		const membershipIds = memberships.map((m) => m.id);
		const { data: assignments, error } = await admin
			.from("sub_company_external_job_assignments")
			.select("*")
			.in("membership_id", membershipIds)
			.order("created_at", { ascending: false });

		if (error) {
			console.error("Error fetching external job assignments:", error);
			return NextResponse.json(
				{ error: "Failed to load assignments" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ assignments: assignments ?? [] });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/sub-company/external-job-assignments error:", e);
		return NextResponse.json(
			{ error: "Failed to load external job assignments" },
			{ status: 500 },
		);
	}
}

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const body = await req.json().catch(() => ({}));
		const membershipId = body?.membershipId ?? body?.membership_id;
		const externalJobId = body?.externalJobId ?? body?.external_job_id;

		if (!membershipId || !externalJobId) {
			return NextResponse.json(
				{ error: "membershipId and externalJobId are required" },
				{ status: 400 },
			);
		}

		const { data: membership, error: memError } = await admin
			.from("sub_company_memberships")
			.select("id, company_id")
			.eq("id", membershipId)
			.maybeSingle();

		if (memError || !membership) {
			return NextResponse.json(
				{ error: "Membership not found" },
				{ status: 404 },
			);
		}

		await assertSubCompanyAdmin(admin, membership.company_id, profile.id);

		const { data: company } = await admin
			.from("sub_companies")
			.select("owner_profile_id")
			.eq("id", membership.company_id)
			.maybeSingle();

		const { data: externalJob } = await admin
			.from("external_jobs")
			.select("id, subcontractor_id")
			.eq("id", externalJobId)
			.maybeSingle();

		if (!externalJob) {
			return NextResponse.json(
				{ error: "External job not found" },
				{ status: 404 },
			);
		}
		if (company && externalJob.subcontractor_id !== company.owner_profile_id) {
			return NextResponse.json(
				{ error: "External job must belong to your company owner" },
				{ status: 400 },
			);
		}

		const { data: assignment, error } = await admin
			.from("sub_company_external_job_assignments")
			.insert({ membership_id: membershipId, external_job_id: externalJobId })
			.select()
			.single();

		if (error) {
			if (error.code === "23505") {
				return NextResponse.json(
					{ error: "This external job is already assigned to this member" },
					{ status: 400 },
				);
			}
			console.error("Error creating external job assignment:", error);
			return NextResponse.json(
				{ error: "Failed to add assignment" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ assignment });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/sub-company/external-job-assignments error:", e);
		return NextResponse.json(
			{ error: "Failed to add external job assignment" },
			{ status: 500 },
		);
	}
}

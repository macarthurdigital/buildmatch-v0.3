/**
 * GET /api/sub-company/job-assignments – List job assignments for a company.
 * POST /api/sub-company/job-assignments – Add job assignment (admin only).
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
			.from("sub_company_job_assignments")
			.select("*")
			.in("membership_id", membershipIds)
			.order("created_at", { ascending: false });

		if (error) {
			console.error("Error fetching job assignments:", error);
			return NextResponse.json(
				{ error: "Failed to load assignments" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ assignments: assignments ?? [] });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/sub-company/job-assignments error:", e);
		return NextResponse.json(
			{ error: "Failed to load job assignments" },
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
		const jobId = body?.jobId ?? body?.job_id;

		if (!membershipId || !jobId) {
			return NextResponse.json(
				{ error: "membershipId and jobId are required" },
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

		const { data: assignment, error } = await admin
			.from("sub_company_job_assignments")
			.insert({ membership_id: membershipId, job_id: jobId })
			.select()
			.single();

		if (error) {
			if (error.code === "23505") {
				return NextResponse.json(
					{ error: "This job is already assigned to this member" },
					{ status: 400 },
				);
			}
			console.error("Error creating job assignment:", error);
			return NextResponse.json(
				{ error: "Failed to add assignment" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ assignment });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/sub-company/job-assignments error:", e);
		return NextResponse.json(
			{ error: "Failed to add job assignment" },
			{ status: 500 },
		);
	}
}

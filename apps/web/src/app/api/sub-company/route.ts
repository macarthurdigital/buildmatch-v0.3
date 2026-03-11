/**
 * GET /api/sub-company – Current user's sub-company with members and invites.
 * POST /api/sub-company – Create a sub-company (subcontractor only).
 * PATCH /api/sub-company – Update company name (admin only).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { assertSubCompanyAdmin, getMySubCompany } from "./lib/helpers";

export async function GET(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const my = await getMySubCompany(admin, profile.id);
		if (!my) {
			return NextResponse.json({ error: "No company found" }, { status: 404 });
		}

		const { data: company, error: companyError } = await admin
			.from("sub_companies")
			.select("*")
			.eq("id", my.companyId)
			.single();

		if (companyError || !company) {
			return NextResponse.json({ error: "Company not found" }, { status: 404 });
		}

		const [membersRes, invitesRes] = await Promise.all([
			admin
				.from("sub_company_memberships")
				.select("*, profile:profiles(id, full_name, email)")
				.eq("company_id", my.companyId)
				.order("created_at", { ascending: true }),
			admin
				.from("sub_company_invites")
				.select("*")
				.eq("company_id", my.companyId)
				.order("created_at", { ascending: false }),
		]);

		return NextResponse.json({
			company,
			members: membersRes.data ?? [],
			invites: invitesRes.data ?? [],
			myMembershipId: my.membershipId,
		});
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/sub-company error:", e);
		return NextResponse.json(
			{ error: "Failed to load company" },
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
		const name = typeof body?.name === "string" ? body.name.trim() : "";
		if (!name) {
			return NextResponse.json({ error: "name is required" }, { status: 400 });
		}

		const existing = await getMySubCompany(admin, profile.id);
		if (existing) {
			return NextResponse.json(
				{ error: "You already belong to a company" },
				{ status: 400 },
			);
		}

		const { data: company, error: companyError } = await admin
			.from("sub_companies")
			.insert({
				name,
				owner_profile_id: profile.id,
			})
			.select()
			.single();

		if (companyError) {
			console.error("Error creating sub_company:", companyError);
			return NextResponse.json(
				{ error: "Failed to create company" },
				{ status: 500 },
			);
		}

		const { error: membershipError } = await admin
			.from("sub_company_memberships")
			.insert({
				company_id: company.id,
				profile_id: profile.id,
				role: "admin",
				status: "active",
			});

		if (membershipError) {
			console.error("Error creating membership:", membershipError);
			await admin.from("sub_companies").delete().eq("id", company.id);
			return NextResponse.json(
				{ error: "Failed to create company" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ company });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/sub-company error:", e);
		return NextResponse.json(
			{ error: "Failed to create company" },
			{ status: 500 },
		);
	}
}

export async function PATCH(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const my = await getMySubCompany(admin, profile.id);
		if (!my) {
			return NextResponse.json({ error: "No company found" }, { status: 404 });
		}

		await assertSubCompanyAdmin(admin, my.companyId, profile.id);

		const body = await req.json().catch(() => ({}));
		const name = typeof body?.name === "string" ? body.name.trim() : "";
		if (!name) {
			return NextResponse.json({ error: "name is required" }, { status: 400 });
		}

		const { data: company, error } = await admin
			.from("sub_companies")
			.update({ name })
			.eq("id", my.companyId)
			.select()
			.single();

		if (error) {
			console.error("Error updating sub_company:", error);
			return NextResponse.json(
				{ error: "Failed to update company" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ company });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH /api/sub-company error:", e);
		return NextResponse.json(
			{ error: "Failed to update company" },
			{ status: 500 },
		);
	}
}

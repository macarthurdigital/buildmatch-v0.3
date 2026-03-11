/**
 * PATCH /api/sub-company/members/[membershipId] – Approve or revoke membership (admin only).
 * DELETE /api/sub-company/members/[membershipId] – Revoke membership (admin only).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { assertSubCompanyAdmin } from "../../lib/helpers";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ membershipId: string }> },
) {
	try {
		const { membershipId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const { data: membership, error: fetchError } = await admin
			.from("sub_company_memberships")
			.select("id, company_id, role, status")
			.eq("id", membershipId)
			.maybeSingle();

		if (fetchError || !membership) {
			return NextResponse.json(
				{ error: "Membership not found" },
				{ status: 404 },
			);
		}

		await assertSubCompanyAdmin(admin, membership.company_id, profile.id);

		const body = await req.json().catch(() => ({}));
		const action = body?.action ?? body?.status;

		if (action === "approve" || action === "active") {
			const { error: updateError } = await admin
				.from("sub_company_memberships")
				.update({ status: "active" })
				.eq("id", membershipId)
				.eq("status", "pending");
			if (updateError) {
				return NextResponse.json(
					{ error: "Failed to approve member" },
					{ status: 500 },
				);
			}
			return NextResponse.json({ success: true, status: "active" });
		}

		if (action === "revoke" || action === "revoked") {
			if (membership.role === "admin") {
				const { count } = await admin
					.from("sub_company_memberships")
					.select("id", { count: "exact", head: true })
					.eq("company_id", membership.company_id)
					.eq("status", "active")
					.eq("role", "admin");
				if ((count ?? 0) <= 1) {
					return NextResponse.json(
						{ error: "Cannot revoke the last admin" },
						{ status: 400 },
					);
				}
			}
			const { error: updateError } = await admin
				.from("sub_company_memberships")
				.update({ status: "revoked" })
				.eq("id", membershipId)
				.neq("status", "revoked");
			if (updateError) {
				return NextResponse.json(
					{ error: "Failed to revoke member" },
					{ status: 500 },
				);
			}
			return NextResponse.json({ success: true, status: "revoked" });
		}

		return NextResponse.json({ error: "Invalid action" }, { status: 400 });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH /api/sub-company/members/[membershipId] error:", e);
		return NextResponse.json(
			{ error: "Failed to update membership" },
			{ status: 500 },
		);
	}
}

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ membershipId: string }> },
) {
	try {
		const { membershipId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const { data: membership, error: fetchError } = await admin
			.from("sub_company_memberships")
			.select("id, company_id, role")
			.eq("id", membershipId)
			.maybeSingle();

		if (fetchError || !membership) {
			return NextResponse.json(
				{ error: "Membership not found" },
				{ status: 404 },
			);
		}

		await assertSubCompanyAdmin(admin, membership.company_id, profile.id);

		if (membership.role === "admin") {
			const { count } = await admin
				.from("sub_company_memberships")
				.select("id", { count: "exact", head: true })
				.eq("company_id", membership.company_id)
				.eq("status", "active")
				.eq("role", "admin");
			if ((count ?? 0) <= 1) {
				return NextResponse.json(
					{ error: "Cannot revoke the last admin" },
					{ status: 400 },
				);
			}
		}

		const { error: updateError } = await admin
			.from("sub_company_memberships")
			.update({ status: "revoked" })
			.eq("id", membershipId);

		if (updateError) {
			return NextResponse.json(
				{ error: "Failed to revoke member" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("DELETE /api/sub-company/members/[membershipId] error:", e);
		return NextResponse.json(
			{ error: "Failed to revoke membership" },
			{ status: 500 },
		);
	}
}

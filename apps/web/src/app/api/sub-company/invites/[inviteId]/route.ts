/**
 * PATCH /api/sub-company/invites/[inviteId] – Revoke/cancel an invite (admin only).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { assertSubCompanyAdmin } from "../../lib/helpers";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ inviteId: string }> },
) {
	try {
		const { inviteId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const { data: invite, error: fetchError } = await admin
			.from("sub_company_invites")
			.select("id, company_id, status")
			.eq("id", inviteId)
			.maybeSingle();

		if (fetchError || !invite) {
			return NextResponse.json({ error: "Invite not found" }, { status: 404 });
		}

		await assertSubCompanyAdmin(admin, invite.company_id, profile.id);

		if (invite.status !== "pending") {
			return NextResponse.json(
				{ error: "Invite is no longer pending" },
				{ status: 400 },
			);
		}

		const { error: updateError } = await admin
			.from("sub_company_invites")
			.update({
				status: "revoked",
				revoked_at: new Date().toISOString(),
				revoked_by_profile_id: profile.id,
			})
			.eq("id", inviteId);

		if (updateError) {
			console.error("Error revoking invite:", updateError);
			return NextResponse.json(
				{ error: "Failed to cancel invite" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH /api/sub-company/invites/[inviteId] error:", e);
		return NextResponse.json(
			{ error: "Failed to cancel invite" },
			{ status: 500 },
		);
	}
}

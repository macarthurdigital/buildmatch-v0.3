/**
 * POST /api/sub-company/accept-invite – Accept invite by code (logged-in subcontractor).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getMySubCompany } from "../lib/helpers";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const existing = await getMySubCompany(admin, profile.id);
		if (existing) {
			return NextResponse.json(
				{ error: "You already have a company membership" },
				{ status: 400 },
			);
		}

		const body = await req.json().catch(() => ({}));
		const inviteCode =
			typeof body?.inviteCode === "string"
				? body.inviteCode.trim().toUpperCase()
				: "";
		if (!inviteCode) {
			return NextResponse.json(
				{ error: "inviteCode is required" },
				{ status: 400 },
			);
		}

		const { data: invite, error: inviteError } = await admin
			.from("sub_company_invites")
			.select("*")
			.eq("invite_code", inviteCode)
			.maybeSingle();

		if (inviteError || !invite) {
			return NextResponse.json(
				{ error: "Invalid invite code" },
				{ status: 400 },
			);
		}
		if (invite.status !== "pending") {
			return NextResponse.json(
				{ error: "Invite is no longer valid" },
				{ status: 400 },
			);
		}
		if (new Date(invite.expires_at) <= new Date()) {
			await admin
				.from("sub_company_invites")
				.update({ status: "expired" })
				.eq("id", invite.id);
			return NextResponse.json(
				{ error: "Invite has expired" },
				{ status: 400 },
			);
		}

		const { error: insertError } = await admin
			.from("sub_company_memberships")
			.insert({
				company_id: invite.company_id,
				profile_id: profile.id,
				role: invite.role,
				status: "pending",
			});

		if (insertError) {
			console.error("Error creating membership:", insertError);
			return NextResponse.json(
				{ error: "Failed to join company" },
				{ status: 500 },
			);
		}

		await admin
			.from("sub_company_invites")
			.update({
				status: "accepted",
				accepted_at: new Date().toISOString(),
				accepted_by_profile_id: profile.id,
			})
			.eq("id", invite.id);

		return NextResponse.json({
			success: true,
			company_id: invite.company_id,
			membership_status: "pending",
		});
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/sub-company/accept-invite error:", e);
		return NextResponse.json(
			{ error: "Failed to accept invite" },
			{ status: 500 },
		);
	}
}

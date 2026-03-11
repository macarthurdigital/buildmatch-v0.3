/**
 * POST /api/sub-company/claim-invite – Claim invite by token (create user + profile + membership). Public.
 */

import { type NextRequest, NextResponse } from "next/server";
import { sendTransactionalEmail } from "@/lib/email-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

interface ClaimBody {
	claimToken: string;
	fullName: string;
	password: string;
	phone?: string;
}

export async function POST(req: NextRequest) {
	try {
		const body = (await req.json().catch(() => ({}))) as ClaimBody;
		const { claimToken, fullName, password, phone } = body;

		if (!claimToken || !fullName || !password) {
			return NextResponse.json(
				{ success: false, error: "Missing required fields" },
				{ status: 400 },
			);
		}

		if (password.length < 8) {
			return NextResponse.json(
				{ success: false, error: "Password must be at least 8 characters" },
				{ status: 400 },
			);
		}

		const admin = getSupabaseAdmin();

		const { data: invite, error: inviteError } = await admin
			.from("sub_company_invites")
			.select("*")
			.eq("claim_token", claimToken)
			.maybeSingle();

		if (inviteError || !invite) {
			return NextResponse.json(
				{ success: false, error: "Invalid invite link" },
				{ status: 400 },
			);
		}
		if (invite.status !== "pending") {
			return NextResponse.json(
				{
					success: false,
					error: "This invite has already been used or is no longer valid",
				},
				{ status: 400 },
			);
		}
		if (new Date(invite.expires_at) <= new Date()) {
			await admin
				.from("sub_company_invites")
				.update({ status: "expired" })
				.eq("id", invite.id);
			return NextResponse.json(
				{ success: false, error: "This invite has expired" },
				{ status: 400 },
			);
		}

		const invitedEmail =
			typeof invite.invited_email === "string"
				? invite.invited_email.trim().toLowerCase()
				: "";

		const { data: authData, error: authError } =
			await admin.auth.admin.createUser({
				email: invitedEmail,
				password,
				email_confirm: true,
				user_metadata: {
					full_name: fullName,
					role: "subcontractor",
				},
			});

		if (authError) {
			console.error("Auth user creation error:", authError);
			return NextResponse.json(
				{ success: false, error: authError.message },
				{ status: 400 },
			);
		}

		const { data: profileData, error: profileError } = await admin
			.from("profiles")
			.insert({
				user_id: authData.user.id,
				email: invitedEmail,
				full_name: fullName,
				phone: phone || null,
				role: "subcontractor",
				application_status: "approved",
			})
			.select("id")
			.single();

		if (profileError) {
			console.error("Profile creation error:", profileError);
			await admin.auth.admin.deleteUser(authData.user.id);
			return NextResponse.json(
				{ success: false, error: "Failed to create profile" },
				{ status: 500 },
			);
		}

		const { error: membershipError } = await admin
			.from("sub_company_memberships")
			.insert({
				company_id: invite.company_id,
				profile_id: profileData.id,
				role: invite.role,
				status: "active",
			});

		if (membershipError) {
			console.error("Membership insert error:", membershipError);
		}

		await admin
			.from("sub_company_invites")
			.update({
				status: "accepted",
				accepted_at: new Date().toISOString(),
				accepted_by_profile_id: profileData.id,
			})
			.eq("id", invite.id);

		try {
			await sendTransactionalEmail({
				type: "welcome",
				to: invitedEmail,
				name: fullName,
			});
		} catch (emailErr) {
			console.error("Claim invite welcome email error:", emailErr);
		}

		return NextResponse.json({
			success: true,
			email: invitedEmail,
			companyId: invite.company_id,
		});
	} catch (error: unknown) {
		console.error("Claim sub-company invite error:", error);
		return NextResponse.json(
			{
				success: false,
				error: error instanceof Error ? error.message : "Unexpected error",
			},
			{ status: 500 },
		);
	}
}

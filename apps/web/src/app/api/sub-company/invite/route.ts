/**
 * POST /api/sub-company/invite – Create an invite (admin only).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getSiteUrl, sendTransactionalEmail } from "@/lib/email-server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { assertSubCompanyAdmin } from "../lib/helpers";

function randomInviteCode(): string {
	return Math.random().toString(36).slice(2, 10).toUpperCase();
}

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
			selectFields: ["full_name"],
		});

		const body = await req.json().catch(() => ({}));
		const companyId = body?.companyId ?? body?.company_id;
		const email =
			typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
		const role = ["admin", "foreman", "other"].includes(body?.role)
			? body.role
			: "foreman";

		if (!companyId || !email) {
			return NextResponse.json(
				{ error: "companyId and email are required" },
				{ status: 400 },
			);
		}

		await assertSubCompanyAdmin(admin, companyId, profile.id);

		const inviteCode = randomInviteCode();

		const { data: invite, error } = await admin
			.from("sub_company_invites")
			.insert({
				company_id: companyId,
				invited_email: email,
				invite_code: inviteCode,
				role,
				created_by_profile_id: profile.id,
			})
			.select()
			.single();

		if (error) {
			console.error("Error creating sub_company_invite:", error);
			return NextResponse.json(
				{ error: "Failed to create invite" },
				{ status: 500 },
			);
		}

		const inviteWithCode = { ...invite, invite_code: inviteCode };
		if (!invite.claim_token) {
			console.error(
				"Created sub_company_invite missing claim_token:",
				invite.id,
			);
			return NextResponse.json({
				invite: inviteWithCode,
				emailSent: false,
				emailError:
					"Invite signup link was unavailable. Share the signup link manually.",
			});
		}

		const baseUrl = getSiteUrl().replace(/\/$/, "");
		const inviteLink = `${baseUrl}/join-sub-company?token=${invite.claim_token}`;

		const { data: company } = await admin
			.from("sub_companies")
			.select("name")
			.eq("id", companyId)
			.maybeSingle();

		const companyName =
			(company as { name?: string } | null)?.name ?? "your company";
		const toEmail = invite.invited_email;
		const name = toEmail.split("@")[0] || "there";

		const emailResult = await sendTransactionalEmail({
			type: "company_invite",
			to: toEmail,
			name,
			inviteLink,
			companyName,
			inviterName:
				typeof profile.full_name === "string" ? profile.full_name : undefined,
		});

		return NextResponse.json({
			invite: inviteWithCode,
			emailSent: emailResult.success,
			emailError: emailResult.success
				? null
				: (emailResult.error ?? "Failed to send invite email"),
		});
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/sub-company/invite error:", e);
		return NextResponse.json(
			{ error: "Failed to create invite" },
			{ status: 500 },
		);
	}
}

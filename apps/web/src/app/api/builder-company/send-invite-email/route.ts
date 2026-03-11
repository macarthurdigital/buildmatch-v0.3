import { type NextRequest, NextResponse } from "next/server";
import { getSiteUrl, sendTransactionalEmail } from "@/lib/email-server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const body = await req.json().catch(() => ({}));
		const inviteId =
			typeof body?.inviteId === "string" ? body.inviteId.trim() : null;
		if (!inviteId) {
			return NextResponse.json(
				{ error: "inviteId is required" },
				{ status: 400 },
			);
		}

		const { data: invite, error: inviteError } = await admin
			.from("builder_company_invites")
			.select("id, company_id, invited_email, invite_code, claim_token, status")
			.eq("id", inviteId)
			.maybeSingle();

		if (inviteError || !invite) {
			return NextResponse.json({ error: "Invite not found" }, { status: 404 });
		}

		if (invite.status !== "pending") {
			return NextResponse.json(
				{ error: "Invite is no longer pending" },
				{ status: 400 },
			);
		}

		if (!invite.claim_token) {
			console.error(
				"[send-invite-email] Invite missing claim_token:",
				inviteId,
			);
			return NextResponse.json(
				{ error: "Invite link not available; please create a new invite." },
				{ status: 400 },
			);
		}

		const { data: membership } = await admin
			.from("builder_company_memberships")
			.select("id")
			.eq("profile_id", profile.id)
			.eq("company_id", invite.company_id)
			.eq("role", "admin")
			.eq("status", "active")
			.maybeSingle();

		if (!membership) {
			return NextResponse.json(
				{ error: "Only company admins can send invite emails" },
				{ status: 403 },
			);
		}

		const baseUrl = getSiteUrl().replace(/\/$/, "");
		const inviteLink = `${baseUrl}/join-company?token=${invite.claim_token}`;

		const { data: company } = await admin
			.from("builder_companies")
			.select("name")
			.eq("id", invite.company_id)
			.maybeSingle();

		const companyName =
			(company as { name?: string } | null)?.name ?? "your company";
		const toEmail = invite.invited_email;
		const name = toEmail.split("@")[0] || "there";

		const result = await sendTransactionalEmail({
			type: "company_invite",
			to: toEmail,
			name,
			inviteLink,
			companyName,
		});

		if (!result.success) {
			console.error(
				"[send-invite-email] sendTransactionalEmail failed:",
				result.error,
			);
			return NextResponse.json(
				{ error: result.error ?? "Failed to send email" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/builder-company/send-invite-email error:", e);
		return NextResponse.json(
			{ error: "Failed to send invite email" },
			{ status: 500 },
		);
	}
}

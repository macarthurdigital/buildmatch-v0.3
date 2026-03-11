/**
 * GET /api/sub-company/claim-invite/[token] – Public. Validate claim token and return invite details.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ token: string }> },
) {
	try {
		const { token } = await params;
		if (!token) {
			return NextResponse.json({ error: "Token required" }, { status: 400 });
		}

		const admin = getSupabaseAdmin();

		const { data: invite, error } = await admin
			.from("sub_company_invites")
			.select("id, company_id, invited_email, role, status, expires_at")
			.eq("claim_token", token)
			.maybeSingle();

		if (error || !invite) {
			return NextResponse.json(
				{ valid: false, error: "Invalid link" },
				{ status: 404 },
			);
		}
		if (invite.status !== "pending") {
			return NextResponse.json({
				valid: false,
				error: "This invite has already been used or is no longer valid",
			});
		}
		if (new Date(invite.expires_at) <= new Date()) {
			return NextResponse.json({
				valid: false,
				error: "This invite has expired",
			});
		}

		const { data: company } = await admin
			.from("sub_companies")
			.select("name")
			.eq("id", invite.company_id)
			.maybeSingle();

		return NextResponse.json({
			valid: true,
			invitedEmail: invite.invited_email,
			companyName: company?.name ?? null,
			role: invite.role,
		});
	} catch (e) {
		console.error("GET /api/sub-company/claim-invite/[token] error:", e);
		return NextResponse.json(
			{ valid: false, error: "Failed to load invite" },
			{ status: 500 },
		);
	}
}

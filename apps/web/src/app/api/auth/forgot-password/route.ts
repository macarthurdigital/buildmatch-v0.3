import { type NextRequest, NextResponse } from "next/server";
import { getSiteUrl, sendTransactionalEmail } from "@/lib/email-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Do not reveal whether the email exists; always return the same success response. */
const FIXED_RESPONSE = { success: true };

export async function POST(req: NextRequest) {
	try {
		const body = await req.json().catch(() => ({}));
		const email = typeof body?.email === "string" ? body.email.trim() : "";

		if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return NextResponse.json(
				{ success: false, error: "Valid email is required" },
				{ status: 400 },
			);
		}

		const admin = getSupabaseAdmin();
		const siteUrl = getSiteUrl().replace(/\/$/, "");
		const redirectTo = `${siteUrl}/reset-password`;

		const { data: linkData, error: linkError } =
			await admin.auth.admin.generateLink({
				type: "recovery",
				email,
				options: { redirectTo },
			});

		// Do not leak existence: if user not found or error, still return success after a short delay
		if (linkError || !linkData?.properties?.action_link) {
			await new Promise((r) => setTimeout(r, 500));
			return NextResponse.json(FIXED_RESPONSE);
		}

		const resetLink = linkData.properties.action_link;

		// Prefer profile full_name for greeting; fallback to "User"
		let name = "User";
		const { data: profile } = await admin
			.from("profiles")
			.select("full_name")
			.eq("email", email)
			.maybeSingle();
		if (profile?.full_name) {
			name = profile.full_name;
		}

		const result = await sendTransactionalEmail({
			type: "password_reset",
			to: email,
			name,
			resetLink,
		});

		if (!result.success) {
			console.error("Forgot-password email failed:", result.error);
			// Still return success to avoid leaking
		}

		return NextResponse.json(FIXED_RESPONSE);
	} catch (err) {
		console.error("forgot-password API error:", err);
		// Return same success to avoid leaking
		return NextResponse.json(FIXED_RESPONSE);
	}
}

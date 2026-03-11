import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import type { Database } from "@/integrations/supabase/types";
import { sendTransactionalEmail } from "@/lib/email-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * POST /api/auth/password-changed
 * Sends a "password updated" confirmation email to the authenticated user.
 * Expects Authorization: Bearer <access_token>.
 */
export async function POST(req: NextRequest) {
	const authHeader = req.headers.get("authorization");
	const token = authHeader?.startsWith("Bearer ")
		? authHeader.slice(7).trim()
		: null;

	if (!token || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	try {
		const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
			auth: { persistSession: false, autoRefreshToken: false },
		});
		const {
			data: { user },
			error: userError,
		} = await supabase.auth.getUser(token);

		if (userError || !user?.email) {
			return NextResponse.json(
				{ error: "Invalid or expired token" },
				{ status: 401 },
			);
		}

		const email = user.email;
		let name = (user.user_metadata?.full_name as string) || "User";
		try {
			const admin = getSupabaseAdmin();
			const { data: profile } = await admin
				.from("profiles")
				.select("full_name")
				.eq("user_id", user.id)
				.maybeSingle();
			if (profile?.full_name) {
				name = profile.full_name;
			}
		} catch {
			// keep name fallback
		}

		const result = await sendTransactionalEmail({
			type: "password_updated",
			to: email,
			name,
		});

		if (!result.success) {
			console.error("[password-changed] Email send failed:", result.error);
			return NextResponse.json(
				{ error: "Failed to send confirmation email" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ success: true });
	} catch (err) {
		console.error("[password-changed] Error:", err);
		return NextResponse.json(
			{ error: "Internal server error" },
			{ status: 500 },
		);
	}
}

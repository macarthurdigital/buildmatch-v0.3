import { type NextRequest, NextResponse } from "next/server";
import { sendTransactionalEmail } from "@/lib/email-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "contact@buildmatch.au";
const RECENT_PROFILE_WINDOW_MINUTES = 5;

export async function POST(req: NextRequest) {
	console.log("[API:NOTIFY] POST /api/notify-admin-application called");
	try {
		const admin = getSupabaseAdmin();

		if (!process.env.RESEND_API_KEY) {
			console.error("[API:NOTIFY] RESEND_API_KEY is not set");
			return NextResponse.json(
				{ success: false, error: "Server misconfigured (RESEND_API_KEY)" },
				{ status: 500 },
			);
		}

		const body = await req.json().catch(() => ({}));
		const { email, name, role } = body as {
			email?: string;
			name?: string;
			role?: string;
		};
		console.log("[API:NOTIFY] Request body:", { email, name, role });

		if (!email || !name || !role) {
			console.error("[API:NOTIFY] Missing required fields:", {
				email: !!email,
				name: !!name,
				role: !!role,
			});
			return NextResponse.json(
				{ success: false, error: "Missing email, name, or role" },
				{ status: 400 },
			);
		}

		if (role !== "builder" && role !== "subcontractor") {
			console.error("[API:NOTIFY] Invalid role:", role);
			return NextResponse.json(
				{ success: false, error: "Invalid role" },
				{ status: 400 },
			);
		}

		const since = new Date(
			Date.now() - RECENT_PROFILE_WINDOW_MINUTES * 60 * 1000,
		).toISOString();
		console.log(
			"[API:NOTIFY] Looking up profile for email:",
			email,
			"created since:",
			since,
		);

		const { data: profile, error: profileError } = await admin
			.from("profiles")
			.select("id, email, created_at")
			.eq("email", email)
			.gte("created_at", since)
			.maybeSingle();

		if (profileError) {
			console.error(
				"[API:NOTIFY] Supabase profile lookup error:",
				profileError.message,
				profileError,
			);
			return NextResponse.json(
				{ success: false, error: "No recent application found for this email" },
				{ status: 400 },
			);
		}

		if (!profile) {
			console.error(
				"[API:NOTIFY] No profile found for email:",
				email,
				"within window. Profile may not have been created yet or RPC failed.",
			);
			return NextResponse.json(
				{ success: false, error: "No recent application found for this email" },
				{ status: 400 },
			);
		}
		console.log("[API:NOTIFY] Found profile:", {
			id: profile.id,
			email: profile.email,
			created_at: profile.created_at,
		});

		console.log(
			"[API:NOTIFY] Sending admin notification email to:",
			ADMIN_EMAIL,
		);
		const result = await sendTransactionalEmail({
			type: "admin_application_submitted",
			to: ADMIN_EMAIL,
			name,
			email,
			role: role as "builder" | "subcontractor",
		});

		if (!result.success) {
			console.error("[API:NOTIFY] Admin email send FAILED:", result.error);
			return NextResponse.json(
				{ success: false, error: result.error ?? "Failed to send admin email" },
				{ status: 500 },
			);
		}
		console.log("[API:NOTIFY] Admin email sent OK:", result.data);

		if (role === "subcontractor") {
			console.log(
				"[API:NOTIFY] Sending welcome email to subcontractor:",
				email,
			);
			const welcomeResult = await sendTransactionalEmail({
				type: "welcome",
				to: email,
				name,
			});
			if (!welcomeResult.success) {
				console.error(
					"[API:NOTIFY] Subcontractor welcome email FAILED:",
					welcomeResult.error,
				);
			} else {
				console.log(
					"[API:NOTIFY] Subcontractor welcome email sent OK:",
					welcomeResult.data,
				);
			}
		}

		return NextResponse.json({ success: true, data: result.data });
	} catch (err: unknown) {
		console.error("[API:NOTIFY] Unexpected error:", err);
		return NextResponse.json(
			{ success: false, error: "Unexpected error" },
			{ status: 500 },
		);
	}
}

import { type NextRequest, NextResponse } from "next/server";
import { getSiteUrl, sendTransactionalEmail } from "@/lib/email-server";
import { createProfileServer } from "@/lib/profile";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "contact@buildmatch.au";

export async function POST(req: NextRequest) {
	console.log("[API:SIGNUP] POST /api/auth/signup called");
	try {
		const body = await req.json().catch(() => ({}));
		const {
			role,
			email,
			password,
			fullName,
			companyName,
			abn,
			phone,
			referredBy,
			builderLicenseNumber,
			trades,
			yearsExperience,
		} = body as {
			role?: string;
			email?: string;
			password?: string;
			fullName?: string;
			companyName?: string;
			abn?: string;
			phone?: string;
			referredBy?: string;
			builderLicenseNumber?: string;
			trades?: string[];
			yearsExperience?: number;
		};

		if (!role || (role !== "builder" && role !== "subcontractor")) {
			return NextResponse.json(
				{ success: false, error: "Invalid role" },
				{ status: 400 },
			);
		}
		if (!email || !password || !fullName) {
			return NextResponse.json(
				{ success: false, error: "Missing required fields" },
				{ status: 400 },
			);
		}

		const admin = getSupabaseAdmin();
		const siteUrl = getSiteUrl().replace(/\/$/, "");
		const redirectTo = `${siteUrl}/auth/callback`;

		console.log(
			"[API:SIGNUP] Step 1 - generateLink for:",
			email,
			"role:",
			role,
			"redirectTo:",
			redirectTo,
		);
		const { data: linkData, error: linkError } =
			await admin.auth.admin.generateLink({
				type: "signup",
				email,
				password,
				options: { redirectTo },
			});

		if (linkError || !linkData?.properties?.action_link) {
			console.error(
				"[API:SIGNUP] generateLink error:",
				linkError?.message,
				linkError,
			);
			// Return a user-safe message; duplicate emails will also land here
			return NextResponse.json(
				{
					success: false,
					error: "This email may already be registered. Please try logging in.",
				},
				{ status: 400 },
			);
		}

		const confirmLink = linkData.properties.action_link;
		const userId = linkData.user.id;
		console.log("[API:SIGNUP] Step 1 OK - userId:", userId);

		console.log("[API:SIGNUP] Step 2 - Creating profile");
		await createProfileServer(admin, {
			userId,
			role: role as "builder" | "subcontractor",
			email,
			fullName,
			companyName: companyName || undefined,
			abn: abn || undefined,
			phone: phone || undefined,
			referredBy: referredBy || undefined,
			builderLicenseNumber: builderLicenseNumber || undefined,
			applicationStatus: "pending",
			trades: trades && trades.length > 0 ? trades : undefined,
			yearsExperience: yearsExperience ?? undefined,
		});
		console.log("[API:SIGNUP] Step 2 OK - Profile created");

		console.log("[API:SIGNUP] Step 3 - Sending confirmation email");
		const confirmResult = await sendTransactionalEmail({
			type: "confirm_email",
			to: email,
			name: fullName,
			confirmLink,
		});
		if (!confirmResult.success) {
			console.error("[API:SIGNUP] Confirm email failed:", confirmResult.error);
		} else {
			console.log(
				"[API:SIGNUP] Step 3 OK - Confirm email sent:",
				confirmResult.data?.id,
			);
		}

		// Notify admin of the new application
		console.log("[API:SIGNUP] Step 4 - Sending admin notification");
		const adminResult = await sendTransactionalEmail({
			type: "admin_application_submitted",
			to: ADMIN_EMAIL,
			name: fullName,
			email,
			role: role as "builder" | "subcontractor",
		});
		if (!adminResult.success) {
			console.error(
				"[API:SIGNUP] Admin notification failed:",
				adminResult.error,
			);
		} else {
			console.log("[API:SIGNUP] Step 4 OK - Admin notified");
		}

		return NextResponse.json({ success: true });
	} catch (err: unknown) {
		const message = err instanceof Error ? err.message : "Unexpected error";
		console.error("[API:SIGNUP] Unexpected error:", message, err);
		return NextResponse.json(
			{ success: false, error: message },
			{ status: 500 },
		);
	}
}

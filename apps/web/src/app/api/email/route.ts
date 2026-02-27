import { type NextRequest, NextResponse } from "next/server";
import type { EmailType } from "@/lib/email-types";
import { sendTransactionalEmail } from "@/lib/email-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Admin notification recipient. Optional; defaults to joshua.dicello@macarthurdigital.com.au */
const ADMIN_EMAIL =
	process.env.ADMIN_EMAIL || "joshua.dicello@macarthurdigital.com.au";
export type { EmailType } from "@/lib/email-types";

interface EmailRequest {
	type: EmailType;
	email?: string;
	name?: string;
	resetLink?: string;
	role?: "builder" | "subcontractor";
	/** For site_diary_report: recipient email */
	to?: string;
	/** For site_diary_report: email subject */
	subject?: string;
	/** For site_diary_report: raw HTML body */
	html?: string;
}

// Simple in-memory rate limiting (per server instance)
// Note: For production at scale, consider using Redis or a database-backed solution
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 5; // 5 requests per minute per email
const ADMIN_NOTIFY_RATE_LIMIT_MAX = 2; // 2 admin-notify requests per minute per user

/**
 * Checks if an email address is within rate limit
 * @param email - Email address to check
 * @returns true if within limit, false if rate limited
 */
function checkRateLimit(email: string): boolean {
	const now = Date.now();
	const key = `email:${email}`;
	const entry = rateLimitMap.get(key);

	if (!entry || now > entry.resetTime) {
		rateLimitMap.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
		return true;
	}

	if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
		return false;
	}

	entry.count++;
	return true;
}

/**
 * Rate limit for admin_application_submitted by caller user id
 */
function checkAdminNotifyRateLimit(userId: string): boolean {
	const now = Date.now();
	const key = `admin_notify:${userId}`;
	const entry = rateLimitMap.get(key);

	if (!entry || now > entry.resetTime) {
		rateLimitMap.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
		return true;
	}

	if (entry.count >= ADMIN_NOTIFY_RATE_LIMIT_MAX) {
		return false;
	}

	entry.count++;
	return true;
}

function getBearerToken(req: NextRequest): string | null {
	const auth = req.headers.get("Authorization") || "";
	const match = auth.match(/^Bearer\s+(.+)$/i);
	return match?.[1] ?? null;
}

// Decode JWT payload to get user ID
function decodeJwtPayload(
	jwt: string,
): { sub?: string; email?: string } | null {
	try {
		const parts = jwt.split(".");
		if (parts.length !== 3) return null;
		// Base64url decode the payload
		const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
		const decoded = atob(payload);
		return JSON.parse(decoded);
	} catch {
		return null;
	}
}

export async function POST(req: NextRequest) {
	try {
		if (!process.env.RESEND_API_KEY) {
			console.error("RESEND_API_KEY is not set");
			return NextResponse.json(
				{ success: false, error: "Email service not configured" },
				{ status: 500 },
			);
		}
		if (!process.env.RESEND_FROM_EMAIL) {
			console.warn(
				"RESEND_FROM_EMAIL is not set; using default. To send to all recipients, set RESEND_FROM_EMAIL to a verified domain address (e.g. BuildMatch <noreply@macarthurdigital.com.au>).",
			);
		}

		const admin = getSupabaseAdmin();

		const jwt = getBearerToken(req);
		let callerUserId: string | null = null;

		// Decode JWT payload to get user ID (works with ES256 tokens), or accept internal secret for server-to-server
		const isInternalCall =
			!!process.env.INTERNAL_EMAIL_SECRET &&
			jwt === process.env.INTERNAL_EMAIL_SECRET;
		if (!isInternalCall && jwt) {
			const jwtPayload = decodeJwtPayload(jwt);
			if (jwtPayload?.sub) {
				callerUserId = jwtPayload.sub;
			}
		}

		const body: EmailRequest = await req.json();
		const {
			type,
			email,
			name,
			resetLink,
			role,
			to,
			subject,
			html,
		} = body;

		// Validate required fields
		if (type === "site_diary_report") {
			if (!to || !subject || !html) {
				return NextResponse.json(
					{ success: false, error: "site_diary_report requires to, subject, html" },
					{ status: 400 },
				);
			}
			// Basic email format check
			if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
				return NextResponse.json(
					{ success: false, error: "Invalid recipient email" },
					{ status: 400 },
				);
			}
		} else {
			if (!type || !email || !name) {
				return NextResponse.json(
					{ success: false, error: "Missing required fields" },
					{ status: 400 },
				);
			}
		}

		if (type === "admin_application_submitted" && !role) {
			return NextResponse.json(
				{ success: false, error: "Missing role for admin_application_submitted" },
				{ status: 400 },
			);
		}

		// Validate email type
		if (
			![
				"welcome",
				"application_approved",
				"application_rejected",
				"password_reset",
				"admin_application_submitted",
				"site_diary_report",
			].includes(type)
		) {
			return NextResponse.json(
				{ success: false, error: "Invalid email type" },
				{ status: 400 },
			);
		}

		// SECURITY: Rate limiting to prevent abuse (skip for internal call so server can notify admin regardless of session)
		if (type === "admin_application_submitted") {
			if (!isInternalCall) {
				if (!callerUserId) {
					return NextResponse.json(
						{ success: false, error: "Unauthorized" },
						{ status: 401 },
					);
				}
				if (!checkAdminNotifyRateLimit(callerUserId)) {
					console.warn(`Admin notify rate limit exceeded for user: ${callerUserId}`);
					return NextResponse.json(
						{
							success: false,
							error: "Too many requests. Please try again later.",
						},
						{ status: 429 },
					);
				}
			}
		} else if (type === "site_diary_report") {
			if (!callerUserId) {
				return NextResponse.json(
					{ success: false, error: "Unauthorized" },
					{ status: 401 },
				);
			}
			if (!checkRateLimit(to!)) {
				console.warn(`Rate limit exceeded for email: ${to}`);
				return NextResponse.json(
					{
						success: false,
						error: "Too many requests. Please try again later.",
					},
					{ status: 429 },
				);
			}
		} else if (!checkRateLimit(email!)) {
			console.warn(`Rate limit exceeded for email: ${email}`);
			return NextResponse.json(
				{
					success: false,
					error: "Too many requests. Please try again later.",
				},
				{ status: 429 },
			);
		}

		// SECURITY: Validate email type permissions (skip when called with internal secret)
		if (!isInternalCall) {
			if (type === "admin_application_submitted") {
				// Require JWT (already enforced above). Validate applicant has recent profile.
				const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
				const { data: targetProfile, error: profileError } = await admin
					.from("profiles")
					.select("id, email, created_at")
					.eq("email", email)
					.gte("created_at", fiveMinutesAgo)
					.maybeSingle();

				if (profileError || !targetProfile) {
					console.error(
						"Applicant email not found in recent profiles for admin notify:",
						email,
					);
					return NextResponse.json(
						{
							success: false,
							error: "Invalid recipient or account not recently created",
						},
						{ status: 400 },
					);
				}
				console.log(
					`Admin application notify validated for recently created profile: ${targetProfile.id}`,
				);
			} else if (type === "welcome") {
				// For welcome emails, verify the email exists in profiles AND was created recently
				const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

				const { data: targetProfile, error: profileError } = await admin
					.from("profiles")
					.select("id, email, created_at")
					.eq("email", email)
					.gte("created_at", fiveMinutesAgo)
					.maybeSingle();

				if (profileError || !targetProfile) {
					console.error(
						"Target email not found in recent profiles for welcome email:",
						email,
					);
					return NextResponse.json(
						{
							success: false,
							error: "Invalid recipient or account not recently created",
						},
						{ status: 400 },
					);
				}

				console.log(
					`Welcome email validated for recently created profile: ${targetProfile.id}`,
				);
			} else if (
				type === "application_approved" ||
				type === "application_rejected"
			) {
				// Require authentication for admin emails
				if (!callerUserId) {
					console.error("Authentication required for approval/rejection emails");
					return NextResponse.json(
						{ success: false, error: "Unauthorized" },
						{ status: 401 },
					);
				}

				// Check if user is an admin using the same has_role function used throughout the app
				const { data: isAdmin, error: roleError } = await admin.rpc(
					"has_role",
					{
						_user_id: callerUserId,
						_role: "admin",
					},
				);

				if (roleError || !isAdmin) {
					console.error(
						"User is not an admin, cannot send approval/rejection emails",
					);
					console.error("Email API admin check failed; caller user_id:", callerUserId);
					return NextResponse.json(
						{
							success: false,
							error: "Forbidden: Admin access required",
						},
						{ status: 403 },
					);
				}
			} else if (type === "password_reset") {
				// Password reset requires authentication
				if (!callerUserId) {
					console.error("Authentication required for password reset emails");
					return NextResponse.json(
						{ success: false, error: "Unauthorized" },
						{ status: 401 },
					);
				}
			}

			// For non-welcome, non-admin-notify, non-site-diary emails, validate that the target email exists in the system
			if (
				type !== "welcome" &&
				type !== "admin_application_submitted" &&
				type !== "site_diary_report"
			) {
				const { data: targetProfile, error: profileError } = await admin
					.from("profiles")
					.select("id, email")
					.eq("email", email)
					.maybeSingle();

				if (profileError || !targetProfile) {
					console.error("Target email not found in profiles:", email);
					return NextResponse.json(
						{ success: false, error: "Invalid recipient" },
						{ status: 400 },
					);
				}
			}
		}

		const recipient =
			type === "admin_application_submitted"
				? ADMIN_EMAIL
				: type === "site_diary_report"
					? to!
					: email!;
		console.log(
			`Sending ${type} email to ${recipient} (requested by user ${callerUserId || "unauthenticated"})`,
		);

		const result = await sendTransactionalEmail({
			type,
			to: recipient,
			name: name!,
			email: type === "admin_application_submitted" ? email : undefined,
			resetLink,
			role,
			subject: type === "site_diary_report" ? subject : undefined,
			html: type === "site_diary_report" ? html : undefined,
		});

		if (!result.success) {
			return NextResponse.json(
				{ success: false, error: result.error ?? "Failed to send email" },
				{ status: 500 },
			);
		}

		console.log("Email sent successfully:", result.data);
		return NextResponse.json({ success: true, data: result.data });
	} catch (error: any) {
		console.error("Error in send-email API:", error);
		return NextResponse.json(
			{ success: false, error: error.message || "Unexpected error" },
			{ status: 500 },
		);
	}
}

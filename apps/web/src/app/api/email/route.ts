import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createElement } from "react";
import AdminApplicationSubmitted from "@/emails/AdminApplicationSubmitted";
import ApplicationApproved from "@/emails/ApplicationApproved";
import { fetchWithRetry } from "@/lib/fetch-with-retry";
import ApplicationRejected from "@/emails/ApplicationRejected";
import PasswordReset from "@/emails/PasswordReset";
import { renderEmail } from "@/emails/render";
import Welcome from "@/emails/Welcome";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
/** Verified-domain "from" address (e.g. "BuildMatch <noreply@macarthurdigital.com.au>"). Required to send to any recipient; Resend only allows testing to your account email when using onboarding@resend.dev. */
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL || "BuildMatch <hello@macarthurdigital.com.au>";
/** Admin notification recipient. Optional; defaults to joshua.dicello@macarthurdigital.com.au */
const ADMIN_EMAIL =
	process.env.ADMIN_EMAIL || "joshua.dicello@macarthurdigital.com.au";
const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export type EmailType =
	| "welcome"
	| "application_approved"
	| "application_rejected"
	| "password_reset"
	| "admin_application_submitted";

interface EmailRequest {
	type: EmailType;
	email: string;
	name: string;
	resetLink?: string;
	role?: "builder" | "subcontractor";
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

/**
 * Gets the site URL from environment variables
 * Priority: Custom domain > VERCEL_URL > localhost fallback
 * Note: VERCEL_URL does NOT automatically use custom domains - it always points to .vercel.app
 * For custom domains, set NEXT_PUBLIC_SITE_URL or SITE_URL environment variable in Vercel
 */
function getSiteUrl(): string {
	// Check for custom domain first (set this in Vercel environment variables)
	if (process.env.NEXT_PUBLIC_SITE_URL) {
		return process.env.NEXT_PUBLIC_SITE_URL;
	}
	if (process.env.SITE_URL) {
		return process.env.SITE_URL;
	}
	// Fall back to VERCEL_URL (always .vercel.app domain, not custom domain)
	if (process.env.VERCEL_URL) {
		return `https://${process.env.VERCEL_URL}`;
	}
	// Development fallback
	return "http://localhost:3000";
}

const SUBJECTS: Record<EmailType, string> = {
	welcome: "Welcome to BuildMatch",
	application_approved: "Congratulations! Your application is approved",
	application_rejected: "Application update - BuildMatch",
	password_reset: "Reset your password - BuildMatch",
	admin_application_submitted: "New BuildMatch application",
};

function getAdminApplicationSubject(role: "builder" | "subcontractor"): string {
	const label = role === "builder" ? "Builder" : "Subcontractor";
	return `New BuildMatch application – ${label}`;
}

/**
 * Generates email content (subject and HTML) using React Email templates.
 */
async function getEmailContent(
	type: EmailType,
	name: string,
	resetLink?: string,
	applicantEmail?: string,
	role?: "builder" | "subcontractor",
): Promise<{ subject: string; html: string }> {
	const siteUrl = getSiteUrl().replace(/\/$/, "");
	const subject =
		type === "admin_application_submitted" && role
			? getAdminApplicationSubject(role)
			: SUBJECTS[type];
	switch (type) {
		case "welcome":
			return {
				subject,
				html: await renderEmail(createElement(Welcome, { name, siteUrl })),
			};
		case "application_approved":
			return {
				subject,
				html: await renderEmail(createElement(ApplicationApproved, { name, siteUrl })),
			};
		case "application_rejected":
			return {
				subject,
				html: await renderEmail(createElement(ApplicationRejected, { name })),
			};
		case "password_reset":
			return {
				subject,
				html: await renderEmail(
					createElement(PasswordReset, { name, resetLink: resetLink ?? "#" }),
				),
			};
		case "admin_application_submitted":
			if (!role || !applicantEmail) {
				throw new Error("admin_application_submitted requires role and applicant email");
			}
			return {
				subject,
				html: await renderEmail(
					createElement(AdminApplicationSubmitted, {
						applicantName: name,
						applicantEmail,
						role,
						siteUrl,
					}),
				),
			};
		default:
			return {
				subject: "BuildMatch notification",
				html: await renderEmail(createElement(Welcome, { name, siteUrl })),
			};
	}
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
		if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
			console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
			return NextResponse.json(
				{ success: false, error: "Server misconfigured" },
				{ status: 500 },
			);
		}

		if (!RESEND_API_KEY) {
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

		const jwt = getBearerToken(req);
		let callerUserId: string | null = null;

		// Create admin client with service role key for database operations
		const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
			auth: {
				persistSession: false,
				autoRefreshToken: false,
			},
			db: {
				schema: "public",
			},
			global: {
				headers: {
					apikey: SUPABASE_SERVICE_ROLE_KEY,
				},
			},
		});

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

		const { type, email, name, resetLink, role }: EmailRequest = await req.json();

		// Validate required fields
		if (!type || !email || !name) {
			return NextResponse.json(
				{ success: false, error: "Missing required fields" },
				{ status: 400 },
			);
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
		} else if (!checkRateLimit(email)) {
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

			// For non-welcome, non-admin-notify emails, validate that the target email exists in the system
			if (type !== "welcome" && type !== "admin_application_submitted") {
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
			type === "admin_application_submitted" ? ADMIN_EMAIL : email;
		console.log(
			`Sending ${type} email to ${recipient} for ${name} (requested by user ${callerUserId || "unauthenticated"})`,
		);

		const emailContent = await getEmailContent(
			type,
			name,
			resetLink,
			type === "admin_application_submitted" ? email : undefined,
			role,
		);

		const res = await fetchWithRetry("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${RESEND_API_KEY}`,
			},
			body: JSON.stringify({
				from: RESEND_FROM_EMAIL,
				to: [recipient],
				subject: emailContent.subject,
				html: emailContent.html,
			}),
		});

		if (!res.ok) {
			const error = await res.text();
			console.error("Resend API error:", error);
			return NextResponse.json(
				{ success: false, error: `Failed to send email: ${error}` },
				{ status: 500 },
			);
		}

		const data = await res.json();
		console.log("Email sent successfully:", data);

		return NextResponse.json({ success: true, data });
	} catch (error: any) {
		console.error("Error in send-email API:", error);
		return NextResponse.json(
			{ success: false, error: error.message || "Unexpected error" },
			{ status: 500 },
		);
	}
}

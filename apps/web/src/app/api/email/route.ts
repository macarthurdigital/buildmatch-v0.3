import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
/** Verified-domain "from" address (e.g. "BuildMatch <noreply@macarthurdigital.com.au>"). Required to send to any recipient; Resend only allows testing to your account email when using onboarding@resend.dev. */
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL || "BuilderConnect <onboarding@resend.dev>";
const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export type EmailType =
	| "welcome"
	| "application_approved"
	| "application_rejected"
	| "password_reset";

interface EmailRequest {
	type: EmailType;
	email: string;
	name: string;
	resetLink?: string;
}

// Simple in-memory rate limiting (per server instance)
// Note: For production at scale, consider using Redis or a database-backed solution
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 5; // 5 requests per minute per email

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

/**
 * Generates email content (subject and HTML) based on email type
 * @param type - Type of email to generate
 * @param name - Recipient's name
 * @param resetLink - Optional password reset link
 * @returns Object with subject and html content
 */
function getEmailContent(
	type: EmailType,
	name: string,
	resetLink?: string,
): { subject: string; html: string } {
	const siteUrl = getSiteUrl();
	switch (type) {
		case "welcome":
			return {
				subject: "Welcome to BuilderConnect! 🎉",
				html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #f97316, #ea580c); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Welcome to BuilderConnect!</h1>
            </div>
            <div style="padding: 30px; background: #f9fafb;">
              <h2 style="color: #1f2937;">Hi ${name},</h2>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                Thank you for applying to join BuilderConnect as a subcontractor! We're excited to have you.
              </p>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                <strong>What happens next?</strong><br>
                Our team will review your application within 1-2 business days. We'll send you an email once your application has been reviewed.
              </p>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                In the meantime, make sure your profile information is complete and accurate to speed up the approval process.
              </p>
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="color: #6b7280; font-size: 14px;">
                  If you have any questions, don't hesitate to reach out to our support team.
                </p>
                <p style="color: #6b7280; font-size: 14px;">
                  Best regards,<br>
                  The BuilderConnect Team
                </p>
              </div>
            </div>
          </div>
        `,
			};

		case "application_approved":
			return {
				subject: "Congratulations! Your Application is Approved ✅",
				html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #22c55e, #16a34a); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Application Approved!</h1>
            </div>
            <div style="padding: 30px; background: #f9fafb;">
              <h2 style="color: #1f2937;">Congratulations ${name}! 🎉</h2>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                Great news! Your application to join BuilderConnect has been approved. You now have full access to our platform.
              </p>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                <strong>What you can do now:</strong>
              </p>
              <ul style="color: #4b5563; font-size: 16px; line-height: 1.8;">
                <li>Browse available jobs in your area</li>
                <li>Submit bids on projects that match your skills</li>
                <li>Connect with builders looking for quality tradespeople</li>
                <li>Build your reputation through reviews</li>
              </ul>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${siteUrl}/login" style="background: #f97316; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
                  Start Finding Jobs
                </a>
              </div>
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="color: #6b7280; font-size: 14px;">
                  Welcome to the BuilderConnect community!<br>
                  The BuilderConnect Team
                </p>
              </div>
            </div>
          </div>
        `,
			};

		case "application_rejected":
			return {
				subject: "Application Update - BuilderConnect",
				html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #6b7280; padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Application Update</h1>
            </div>
            <div style="padding: 30px; background: #f9fafb;">
              <h2 style="color: #1f2937;">Hi ${name},</h2>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                Thank you for your interest in joining BuilderConnect. After reviewing your application, we're unable to approve it at this time.
              </p>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                This could be due to incomplete information or documentation. If you believe this was in error, please contact our support team for more information.
              </p>
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="color: #6b7280; font-size: 14px;">
                  Best regards,<br>
                  The BuilderConnect Team
                </p>
              </div>
            </div>
          </div>
        `,
			};

		case "password_reset":
			return {
				subject: "Reset Your Password - BuilderConnect",
				html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #f97316, #ea580c); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Password Reset</h1>
            </div>
            <div style="padding: 30px; background: #f9fafb;">
              <h2 style="color: #1f2937;">Hi ${name},</h2>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                We received a request to reset your password. Click the button below to create a new password:
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${resetLink || "#"}" style="background: #f97316; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
                  Reset Password
                </a>
              </div>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
                This link will expire in 1 hour. If you didn't request a password reset, you can safely ignore this email.
              </p>
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="color: #6b7280; font-size: 14px;">
                  Best regards,<br>
                  The BuilderConnect Team
                </p>
              </div>
            </div>
          </div>
        `,
			};

		default:
			return {
				subject: "BuilderConnect Notification",
				html: `<p>Hello ${name}, you have a new notification from BuilderConnect.</p>`,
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

		// Decode JWT payload to get user ID (works with ES256 tokens)
		if (jwt) {
			const jwtPayload = decodeJwtPayload(jwt);
			if (jwtPayload?.sub) {
				callerUserId = jwtPayload.sub;
			}
		}

		const { type, email, name, resetLink }: EmailRequest = await req.json();

		// Validate required fields
		if (!type || !email || !name) {
			return NextResponse.json(
				{ success: false, error: "Missing required fields" },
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
			].includes(type)
		) {
			return NextResponse.json(
				{ success: false, error: "Invalid email type" },
				{ status: 400 },
			);
		}

		// SECURITY: Rate limiting to prevent abuse
		if (!checkRateLimit(email)) {
			console.warn(`Rate limit exceeded for email: ${email}`);
			return NextResponse.json(
				{
					success: false,
					error: "Too many requests. Please try again later.",
				},
				{ status: 429 },
			);
		}

		// SECURITY: Validate email type permissions
		if (type === "welcome") {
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

		// For non-welcome emails, validate that the target email exists in the system
		if (type !== "welcome") {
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

		console.log(
			`Sending ${type} email to ${email} for ${name} (requested by user ${callerUserId || "unauthenticated"})`,
		);

		const emailContent = getEmailContent(type, name, resetLink);

		const res = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${RESEND_API_KEY}`,
			},
			body: JSON.stringify({
				from: RESEND_FROM_EMAIL,
				to: [email],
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

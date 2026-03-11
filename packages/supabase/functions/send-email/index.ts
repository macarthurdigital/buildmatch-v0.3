import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Headers":
		"authorization, x-client-info, apikey, content-type",
};

interface EmailRequest {
	type:
		| "welcome"
		| "application_approved"
		| "application_rejected"
		| "password_reset"
		| "company_invite";
	email: string;
	name: string;
	resetLink?: string;
	inviteLink?: string;
	companyName?: string;
}

// Simple in-memory rate limiting (per function instance)
// Note: For production at scale, consider using Redis or a database-backed solution
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 5; // 5 requests per minute per email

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

const getEmailContent = (type: string, name: string, resetLink?: string) => {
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
                <a href="https://builderconnect.com/login" style="background: #f97316; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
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
                <a href="${resetLink}" style="background: #f97316; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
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
};

const getCompanyInviteContent = (
	name: string,
	companyName?: string,
	inviteLink?: string,
) => {
	return {
		subject: `You've been invited to join ${companyName || "a company"} on BuildMatch`,
		html: `
       <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
         <div style="background: linear-gradient(135deg, #f97316, #ea580c); padding: 30px; text-align: center;">
           <h1 style="color: white; margin: 0;">You're Invited!</h1>
         </div>
         <div style="padding: 30px; background: #f9fafb;">
           <h2 style="color: #1f2937;">Hi there,</h2>
           <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
             <strong>${name}</strong> has invited you to join <strong>${companyName || "their company"}</strong> on BuildMatch as a Site Manager.
           </p>
           <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
             As a Site Manager, you'll be able to:
           </p>
           <ul style="color: #4b5563; font-size: 16px; line-height: 1.8;">
             <li>View and manage jobs at your assigned sites</li>
             <li>Communicate with subcontractors</li>
             <li>Track project milestones and progress</li>
           </ul>
           <div style="text-align: center; margin: 30px 0;">
             <a href="${inviteLink}" style="background: #f97316; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
               Create Account & Join
             </a>
           </div>
           <p style="color: #6b7280; font-size: 14px;">
             This invite link expires in 7 days.
           </p>
           <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
             <p style="color: #6b7280; font-size: 14px;">
               Best regards,<br>
               The BuildMatch Team
             </p>
           </div>
         </div>
       </div>
     `,
	};
};

const handler = async (req: Request): Promise<Response> => {
	// Handle CORS preflight requests
	if (req.method === "OPTIONS") {
		return new Response(null, { headers: corsHeaders });
	}

	try {
		// Create Supabase client with service role for verification
		const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

		const {
			type,
			email,
			name,
			resetLink,
			inviteLink,
			companyName,
		}: EmailRequest = await req.json();

		// SECURITY: Rate limiting to prevent abuse
		if (!checkRateLimit(email)) {
			console.warn(`Rate limit exceeded for email: ${email}`);
			return new Response(
				JSON.stringify({
					success: false,
					error: "Too many requests. Please try again later.",
				}),
				{
					status: 429,
					headers: { ...corsHeaders, "Content-Type": "application/json" },
				},
			);
		}

		// SECURITY: Validate authentication for most email types
		// Welcome emails are allowed during signup when user just created their account
		const authHeader = req.headers.get("Authorization");
		let user = null;

		if (authHeader) {
			const token = authHeader.replace("Bearer ", "");
			const {
				data: { user: authUser },
				error: authError,
			} = await supabaseAdmin.auth.getUser(token);

			if (!authError && authUser) {
				user = authUser;
			}
		}

		// SECURITY: Validate email type permissions
		// - 'welcome': Allowed during signup - verify email exists in profiles (created recently)
		// - 'application_approved'/'application_rejected': Only allowed for admin users
		// - 'password_reset': Requires authentication

		if (type === "welcome") {
			// For welcome emails, verify the email exists in profiles AND was created recently
			// This prevents abuse by only allowing welcome emails for newly created accounts
			const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

			const { data: targetProfile, error: profileError } = await supabaseAdmin
				.from("profiles")
				.select("id, email, created_at")
				.eq("email", email)
				.gte("created_at", fiveMinutesAgo) // Only profiles created in the last 5 minutes
				.maybeSingle();

			if (profileError || !targetProfile) {
				console.error(
					"Target email not found in recent profiles for welcome email:",
					email,
				);
				return new Response(
					JSON.stringify({
						success: false,
						error: "Invalid recipient or account not recently created",
					}),
					{
						status: 400,
						headers: { ...corsHeaders, "Content-Type": "application/json" },
					},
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
			if (!user) {
				console.error("Authentication required for approval/rejection emails");
				return new Response(
					JSON.stringify({ success: false, error: "Unauthorized" }),
					{
						status: 401,
						headers: { ...corsHeaders, "Content-Type": "application/json" },
					},
				);
			}

			// Check if user is an admin
			const { data: userRole, error: roleError } = await supabaseAdmin
				.from("user_roles")
				.select("role")
				.eq("user_id", user.id)
				.eq("role", "admin")
				.maybeSingle();

			if (roleError || !userRole) {
				console.error(
					"User is not an admin, cannot send approval/rejection emails",
				);
				return new Response(
					JSON.stringify({
						success: false,
						error: "Forbidden: Admin access required",
					}),
					{
						status: 403,
						headers: { ...corsHeaders, "Content-Type": "application/json" },
					},
				);
			}
		} else if (type === "password_reset") {
			// Password reset requires authentication
			if (!user) {
				console.error("Authentication required for password reset emails");
				return new Response(
					JSON.stringify({ success: false, error: "Unauthorized" }),
					{
						status: 401,
						headers: { ...corsHeaders, "Content-Type": "application/json" },
					},
				);
			}
		} else if (type === "company_invite") {
			// Company invite emails require authentication
			if (!user) {
				console.error("Authentication required for company invite emails");
				return new Response(
					JSON.stringify({ success: false, error: "Unauthorized" }),
					{
						status: 401,
						headers: { ...corsHeaders, "Content-Type": "application/json" },
					},
				);
			}

			// Company invite emails are for NEW users who don't have profiles yet
			// So we skip the profile lookup - just validate the sender is authenticated
		}

		// For non-welcome and non-company_invite emails, validate that the target email exists in the system
		if (type !== "welcome" && type !== "company_invite") {
			const { data: targetProfile, error: profileError } = await supabaseAdmin
				.from("profiles")
				.select("id, email")
				.eq("email", email)
				.maybeSingle();

			if (profileError || !targetProfile) {
				console.error("Target email not found in profiles:", email);
				return new Response(
					JSON.stringify({ success: false, error: "Invalid recipient" }),
					{
						status: 400,
						headers: { ...corsHeaders, "Content-Type": "application/json" },
					},
				);
			}
		}

		console.log(
			`Sending ${type} email to ${email} for ${name} (requested by user ${user?.id || "unauthenticated"})`,
		);

		if (!RESEND_API_KEY) {
			console.error("RESEND_API_KEY is not set");
			throw new Error("Email service not configured");
		}

		const emailContent =
			type === "company_invite"
				? getCompanyInviteContent(name, companyName, inviteLink)
				: getEmailContent(type, name, resetLink);

		const res = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${RESEND_API_KEY}`,
			},
			body: JSON.stringify({
				from: "BuilderConnect <onboarding@resend.dev>",
				to: [email],
				subject: emailContent.subject,
				html: emailContent.html,
			}),
		});

		if (!res.ok) {
			const error = await res.text();
			console.error("Resend API error:", error);
			throw new Error(`Failed to send email: ${error}`);
		}

		const data = await res.json();
		console.log("Email sent successfully:", data);

		return new Response(JSON.stringify({ success: true, data }), {
			status: 200,
			headers: {
				"Content-Type": "application/json",
				...corsHeaders,
			},
		});
	} catch (error: any) {
		console.error("Error in send-email function:", error);
		return new Response(
			JSON.stringify({ success: false, error: error.message }),
			{
				status: 500,
				headers: { "Content-Type": "application/json", ...corsHeaders },
			},
		);
	}
};

serve(handler);

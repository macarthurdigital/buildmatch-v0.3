/**
 * Server-only transactional email module.
 * Used by API routes (notifications, Stripe webhook, notify-matching) to send
 * Resend emails for in-app notification types. Do not import from client code.
 */

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL || "BuilderConnect <onboarding@resend.dev>";

/** Notification types that trigger a transactional email (whitelist). */
export const TRANSACTIONAL_EMAIL_TYPES = [
	"milestone_approved",
	"milestone_complete",
	"milestone_paid",
	"time_log_approved",
	"time_log_rejected",
	"time_log_submitted",
	"job_updated",
	"bid_accepted",
	"bid_rejected",
	"bid_received",
	"job_completion_requested",
	"job_completion_approved",
	"variation_request",
	"variation_approved",
	"variation_rejected",
	"site_visit_requested",
	"site_visit_accepted",
	"site_visit_rejected",
	"job_match",
	"private_job_invite",
	"milestone_disputed",
	"stripe_dispute_created",
	"stripe_dispute_updated",
	"stripe_dispute_closed",
	"refund_processed",
	"refund_requested",
	"refund_request_approved",
	"refund_request_rejected",
	"refund_adjustment_proposed",
	"refund_adjustment_declined",
	"subscription_activated",
	"subscription_renewed",
	"subscription_canceled",
] as const;

export type TransactionalEmailType = (typeof TRANSACTIONAL_EMAIL_TYPES)[number];

export function isTransactionalEmailType(
	type: string,
): type is TransactionalEmailType {
	return (TRANSACTIONAL_EMAIL_TYPES as readonly string[]).includes(type);
}

/**
 * Site URL for absolute links in emails.
 * Priority: NEXT_PUBLIC_SITE_URL > SITE_URL > VERCEL_URL > localhost.
 */
export function getSiteUrl(): string {
	if (process.env.NEXT_PUBLIC_SITE_URL) {
		return process.env.NEXT_PUBLIC_SITE_URL;
	}
	if (process.env.SITE_URL) {
		return process.env.SITE_URL;
	}
	if (process.env.VERCEL_URL) {
		return `https://${process.env.VERCEL_URL}`;
	}
	return "http://localhost:3000";
}

interface Recipient {
	email: string;
	full_name: string | null;
}

/** Resolve recipient email and name from profiles by user_id. */
export async function getRecipient(
	admin: { from: (table: string) => unknown },
	userId: string,
): Promise<Recipient | null> {
	const { data } = await (admin as any)
		.from("profiles")
		.select("email, full_name")
		.eq("user_id", userId)
		.maybeSingle();
	return data ?? null;
}

function wrapHtml(body: string, ctaUrl: string, ctaLabel: string): string {
	return `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <div style="background: linear-gradient(135deg, #f97316, #ea580c); padding: 30px; text-align: center;">
    <h1 style="color: white; margin: 0;">BuildMatch</h1>
  </div>
  <div style="padding: 30px; background: #f9fafb;">
    ${body}
    <div style="text-align: center; margin: 30px 0;">
      <a href="${ctaUrl}" style="background: #f97316; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
        ${ctaLabel}
      </a>
    </div>
    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
      <p style="color: #6b7280; font-size: 14px;">
        You're receiving this because you use BuildMatch.<br>
        The BuildMatch Team
      </p>
    </div>
  </div>
</div>
`.trim();
}

/** Subject line per type (clear, short; no emoji in subject). */
function getSubject(type: TransactionalEmailType): string {
	const subjects: Record<TransactionalEmailType, string> = {
		milestone_approved: "Milestone approved",
		milestone_complete: "Milestone work completed",
		milestone_paid: "Payment received",
		time_log_approved: "Timesheet approved",
		time_log_rejected: "Timesheet needs attention",
		time_log_submitted: "Timesheet submitted",
		job_updated: "Job updated",
		bid_accepted: "Bid accepted",
		bid_rejected: "Bid not selected",
		bid_received: "New bid received",
		job_completion_requested: "Job marked complete",
		job_completion_approved: "Job completed",
		variation_request: "Variation requested",
		variation_approved: "Variation approved",
		variation_rejected: "Variation rejected",
		site_visit_requested: "Site visit requested",
		site_visit_accepted: "Site visit confirmed",
		site_visit_rejected: "Site visit update",
		job_match: "New job match",
		private_job_invite: "Private job invitation",
		milestone_disputed: "Milestone disputed",
		stripe_dispute_created: "Payment dispute opened",
		stripe_dispute_updated: "Payment dispute updated",
		stripe_dispute_closed: "Payment dispute resolved",
		refund_processed: "Refund processed",
		refund_requested: "Refund requested",
		refund_request_approved: "Refund request approved",
		refund_request_rejected: "Refund request declined",
		refund_adjustment_proposed: "Refund proposal from builder",
		refund_adjustment_declined: "Refund adjustment declined",
		subscription_activated: "Your subscription is active",
		subscription_renewed: "Subscription renewed",
		subscription_canceled: "Subscription ended",
	};
	return subjects[type] ?? "BuildMatch notification";
}

/**
 * Build HTML email from notification content. Uses shared layout and CTA.
 */
export function getTransactionalTemplate(
	type: TransactionalEmailType,
	name: string,
	message: string,
	actionUrl: string,
): { subject: string; html: string } {
	const subject = getSubject(type);
	const greeting = name ? `Hi ${name},` : "Hi,";
	const body = `
    <h2 style="color: #1f2937;">${greeting}</h2>
    <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">
      ${message.replace(/\n/g, "<br>")}
    </p>
  `.trim();
	const html = wrapHtml(body, actionUrl, "View in BuildMatch");
	return { subject, html };
}

export interface SendTransactionalEmailParams {
	recipientUserId: string;
	type: TransactionalEmailType | "milestone_paid";
	title: string;
	message: string;
	link?: string;
	jobTitle?: string;
	amount?: number;
}

/**
 * Send a transactional email via Resend. Resolves recipient from profiles,
 * builds absolute action URL, and sends. Logs errors but does not throw
 * (best-effort so notification insert is not failed by email).
 */
export async function sendTransactionalEmail(
	admin: { from: (table: string) => unknown },
	params: SendTransactionalEmailParams,
): Promise<void> {
	if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) {
		console.warn(
			"[transactional-email] RESEND_API_KEY or RESEND_FROM_EMAIL not set; skipping email",
		);
		return;
	}

	const recipient = await getRecipient(admin, params.recipientUserId);
	if (!recipient?.email) {
		console.warn(
			"[transactional-email] No email for user:",
			params.recipientUserId,
		);
		return;
	}

	const baseUrl = getSiteUrl().replace(/\/$/, "");
	const path = params.link?.startsWith("/") ? params.link : `/${params.link ?? ""}`;
	const actionUrl = `${baseUrl}${path}`;

	const typeForTemplate: TransactionalEmailType =
		params.type === "milestone_paid" ? "milestone_paid" : params.type;
	const { subject, html } = getTransactionalTemplate(
		typeForTemplate,
		recipient.full_name ?? "there",
		params.message,
		actionUrl,
	);

	try {
		const res = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${RESEND_API_KEY}`,
			},
			body: JSON.stringify({
				from: RESEND_FROM_EMAIL,
				to: [recipient.email],
				subject,
				html,
			}),
		});
		if (!res.ok) {
			const errText = await res.text();
			console.error("[transactional-email] Resend error:", res.status, errText);
		}
	} catch (error) {
		console.error("[transactional-email] Send failed:", error);
	}
}

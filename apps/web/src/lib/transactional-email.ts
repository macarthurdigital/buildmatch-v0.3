/**
 * Server-only transactional email module.
 * Used by API routes (notifications, Stripe webhook, notify-matching) to send
 * Resend emails for in-app notification types. Do not import from client code.
 */

import { createElement } from "react";
import { renderEmail } from "@/emails/render";
import Transactional from "@/emails/Transactional";
import { fetchWithRetry } from "@/lib/fetch-with-retry";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL || "BuildMatch <noreply@buildmatch.au>";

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
	"site_visit_counter_proposed",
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
	"payment_failed",
] as const;

export type TransactionalEmailType = (typeof TRANSACTIONAL_EMAIL_TYPES)[number];

export function isTransactionalEmailType(
	type: string,
): type is TransactionalEmailType {
	return (TRANSACTIONAL_EMAIL_TYPES as readonly string[]).includes(type);
}

/**
 * Base URL for absolute links in emails.
 * Dev: http://localhost:3001. Prod: set NEXT_PUBLIC_SITE_URL or SITE_URL to https://buildmatch.au.
 * Preview (Vercel): uses https://staging.buildmatch.au when VERCEL_ENV=preview unless overridden.
 * Priority: NEXT_PUBLIC_SITE_URL > SITE_URL > VERCEL_ENV=preview (staging) > VERCEL_URL > localhost:3001.
 */
export function getSiteUrl(): string {
	if (process.env.NEXT_PUBLIC_SITE_URL) {
		return process.env.NEXT_PUBLIC_SITE_URL;
	}
	if (process.env.SITE_URL) {
		return process.env.SITE_URL;
	}
	if (process.env.VERCEL_ENV === "preview") {
		return "https://staging.buildmatch.au";
	}
	if (process.env.VERCEL_URL) {
		return `https://${process.env.VERCEL_URL}`;
	}
	return "http://localhost:3001";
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
		variation_request: "Variation awaiting final approval",
		variation_approved: "Variation fully approved",
		variation_rejected: "Variation rejected",
		site_visit_requested: "Site visit requested",
		site_visit_counter_proposed: "Site visit counter-proposal",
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
		payment_failed: "Payment failed",
	};
	return subjects[type] ?? "BuildMatch notification";
}

/**
 * Build HTML email from notification content using React Email template.
 */
export async function getTransactionalTemplate(
	type: TransactionalEmailType,
	name: string,
	message: string,
	actionUrl: string,
): Promise<{ subject: string; html: string }> {
	const subject = getSubject(type);
	const html = await renderEmail(
		createElement(Transactional, {
			name,
			message,
			ctaUrl: actionUrl,
			ctaLabel: "View in BuildMatch",
		}),
	);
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
	const path = params.link?.startsWith("/")
		? params.link
		: `/${params.link ?? ""}`;
	const actionUrl = `${baseUrl}${path}`;

	const typeForTemplate: TransactionalEmailType =
		params.type === "milestone_paid" ? "milestone_paid" : params.type;
	const { subject, html } = await getTransactionalTemplate(
		typeForTemplate,
		recipient.full_name ?? "there",
		params.message,
		actionUrl,
	);

	try {
		const res = await fetchWithRetry("https://api.resend.com/emails", {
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

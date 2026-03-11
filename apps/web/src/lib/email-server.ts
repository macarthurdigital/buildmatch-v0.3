import { createElement } from "react";
import AdminApplicationSubmitted from "@/emails/AdminApplicationSubmitted";
import ApplicationApproved from "@/emails/ApplicationApproved";
import ApplicationRejected from "@/emails/ApplicationRejected";
import CompanyInvite from "@/emails/CompanyInvite";
import ConfirmEmail from "@/emails/ConfirmEmail";
import PasswordReset from "@/emails/PasswordReset";
import PasswordUpdated from "@/emails/PasswordUpdated";
import { renderEmail } from "@/emails/render";
import Welcome from "@/emails/Welcome";
import type { EmailType } from "@/lib/email-types";
import { fetchWithRetry } from "@/lib/fetch-with-retry";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL || "BuildMatch <noreply@buildmatch.au>";

/**
 * Base URL for auth redirects and links in emails.
 * Dev: use http://localhost:3001 (web app port). Prod: set NEXT_PUBLIC_SITE_URL or SITE_URL to https://buildmatch.au.
 * Preview (Vercel): uses https://staging.buildmatch.au when VERCEL_ENV=preview unless overridden.
 * Priority: NEXT_PUBLIC_SITE_URL > SITE_URL > VERCEL_ENV=preview (staging) > VERCEL_URL > localhost:3001.
 */
export function getSiteUrl(): string {
	if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
	if (process.env.SITE_URL) return process.env.SITE_URL;
	if (process.env.VERCEL_ENV === "preview")
		return "https://staging.buildmatch.au";
	if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
	return "http://localhost:3001";
}

const SUBJECTS: Record<EmailType, string> = {
	welcome: "Welcome to BuildMatch",
	application_approved: "Congratulations! Your application is approved",
	application_rejected: "Application update - BuildMatch",
	password_reset: "Reset your password - BuildMatch",
	password_updated: "Your BuildMatch password was updated",
	admin_application_submitted: "New BuildMatch application",
	site_diary_report: "Site Diary Report",
	confirm_email: "Confirm your BuildMatch email",
	company_invite: "You're invited to join a company on BuildMatch",
};

function getAdminApplicationSubject(role: "builder" | "subcontractor"): string {
	const label = role === "builder" ? "Builder" : "Subcontractor";
	return `New BuildMatch application – ${label}`;
}

async function buildEmailContent(
	type: EmailType,
	name: string,
	opts: {
		resetLink?: string;
		confirmLink?: string;
		applicantEmail?: string;
		role?: "builder" | "subcontractor";
		subject?: string;
		html?: string;
		inviteLink?: string;
		companyName?: string;
		inviterName?: string;
	},
): Promise<{ subject: string; html: string }> {
	const siteUrl = getSiteUrl().replace(/\/$/, "");

	if (type === "site_diary_report") {
		if (opts.subject == null || opts.html == null) {
			throw new Error("site_diary_report requires subject and html");
		}
		return { subject: opts.subject, html: opts.html };
	}

	const subject =
		type === "admin_application_submitted" && opts.role
			? getAdminApplicationSubject(opts.role)
			: type === "company_invite" && opts.companyName
				? `You're invited to join ${opts.companyName} on BuildMatch`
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
				html: await renderEmail(
					createElement(ApplicationApproved, { name, siteUrl }),
				),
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
					createElement(PasswordReset, {
						name,
						resetLink: opts.resetLink ?? "#",
					}),
				),
			};
		case "password_updated":
			return {
				subject,
				html: await renderEmail(
					createElement(PasswordUpdated, { name, siteUrl }),
				),
			};
		case "admin_application_submitted":
			if (!opts.role || !opts.applicantEmail) {
				throw new Error(
					"admin_application_submitted requires role and applicant email",
				);
			}
			return {
				subject,
				html: await renderEmail(
					createElement(AdminApplicationSubmitted, {
						applicantName: name,
						applicantEmail: opts.applicantEmail,
						role: opts.role,
						siteUrl,
					}),
				),
			};
		case "confirm_email":
			if (!opts.confirmLink) {
				throw new Error("confirm_email requires confirmLink");
			}
			return {
				subject,
				html: await renderEmail(
					createElement(ConfirmEmail, {
						name,
						confirmLink: opts.confirmLink,
					}),
				),
			};
		case "company_invite":
			if (!opts.inviteLink || !opts.companyName) {
				throw new Error("company_invite requires inviteLink and companyName");
			}
			return {
				subject,
				html: await renderEmail(
					createElement(CompanyInvite, {
						inviteLink: opts.inviteLink,
						companyName: opts.companyName,
						inviterName: opts.inviterName,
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

export interface SendTransactionalEmailParams {
	type: EmailType;
	to: string;
	name: string;
	email?: string;
	resetLink?: string;
	confirmLink?: string;
	role?: "builder" | "subcontractor";
	subject?: string;
	html?: string;
	inviteLink?: string;
	companyName?: string;
	inviterName?: string;
}

export interface SendTransactionalEmailResult {
	success: boolean;
	data?: { id: string };
	error?: string;
}

/**
 * Server-only: builds email content from React Email templates and sends via Resend.
 * No auth, rate limiting, or profile checks — callers must perform those.
 */
export async function sendTransactionalEmail(
	params: SendTransactionalEmailParams,
): Promise<SendTransactionalEmailResult> {
	console.log("[EMAIL] sendTransactionalEmail called:", {
		type: params.type,
		to: params.to,
		role: params.role,
	});

	if (!RESEND_API_KEY) {
		console.error("[EMAIL] RESEND_API_KEY is not set — cannot send email");
		return { success: false, error: "Email service not configured" };
	}

	const {
		type,
		to,
		name,
		email,
		resetLink,
		confirmLink,
		role,
		subject,
		html,
		inviteLink,
		companyName,
		inviterName,
	} = params;

	let content: { subject: string; html: string };
	try {
		content = await buildEmailContent(type, name, {
			resetLink,
			confirmLink,
			applicantEmail: email,
			role,
			subject,
			html,
			inviteLink,
			companyName,
			inviterName,
		});
		console.log(
			"[EMAIL] Email content built OK. Subject:",
			content.subject,
			"HTML length:",
			content.html?.length,
		);
	} catch (buildError: any) {
		console.error(
			"[EMAIL] buildEmailContent threw:",
			buildError.message,
			buildError,
		);
		return {
			success: false,
			error: `Failed to build email: ${buildError.message}`,
		};
	}

	const payload = {
		from: RESEND_FROM_EMAIL,
		to: [to],
		subject: content.subject,
		html: content.html,
	};
	console.log(
		"[EMAIL] Sending via Resend API. From:",
		RESEND_FROM_EMAIL,
		"To:",
		to,
	);

	try {
		const res = await fetchWithRetry("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${RESEND_API_KEY}`,
			},
			body: JSON.stringify(payload),
		});

		if (!res.ok) {
			const errText = await res.text();
			console.error("[EMAIL] Resend API returned error:", res.status, errText);
			return { success: false, error: `Failed to send email: ${errText}` };
		}

		const data = (await res.json()) as { id?: string };
		console.log("[EMAIL] Resend API success. Email ID:", data?.id);
		return { success: true, data: data?.id ? { id: data.id } : undefined };
	} catch (fetchError: any) {
		console.error(
			"[EMAIL] Resend API fetch threw:",
			fetchError.message,
			fetchError,
		);
		return {
			success: false,
			error: `Resend fetch error: ${fetchError.message}`,
		};
	}
}

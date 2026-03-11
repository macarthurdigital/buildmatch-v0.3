import { type NextRequest, NextResponse } from "next/server";
import { fetchWithRetry } from "@/lib/fetch-with-retry";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL || "BuildMatch <noreply@buildmatch.au>";
const CONTACT_TO_EMAIL =
	process.env.CONTACT_TO_EMAIL || "contact@buildmatch.au";

/** Rate limit: 5 submissions per minute per IP */
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 5;
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(ip: string): boolean {
	const now = Date.now();
	const entry = rateLimitMap.get(ip);
	if (!entry || now > entry.resetTime) {
		rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
		return true;
	}
	if (entry.count >= RATE_LIMIT_MAX) return false;
	entry.count++;
	return true;
}

function escapeHtml(unsafe: string): string {
	return unsafe
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#039;");
}

const USER_TYPE_LABELS: Record<string, string> = {
	builder: "Builder / General Contractor",
	subcontractor: "Subcontractor",
	other: "Other",
};

/** Contact form (general): firstName, lastName, email, userType, message */
export type ContactBody = {
	type: "contact";
	firstName: string;
	lastName: string;
	email: string;
	userType: string;
	message: string;
};

/** Contact sales form: firstName, lastName, email, company, teamSize?, message */
export type ContactSalesBody = {
	type: "contact-sales";
	firstName: string;
	lastName: string;
	email: string;
	company: string;
	teamSize?: string;
	message?: string;
};

export type ContactRequestBody = ContactBody | ContactSalesBody;

function getClientIp(req: NextRequest): string {
	const forwarded = req.headers.get("x-forwarded-for");
	if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
	return req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: NextRequest) {
	const ip = getClientIp(req);
	if (!checkRateLimit(ip)) {
		return NextResponse.json(
			{ success: false, error: "Too many requests. Please try again later." },
			{ status: 429 },
		);
	}

	if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) {
		console.error("[contact] RESEND_API_KEY or RESEND_FROM_EMAIL not set");
		return NextResponse.json(
			{ success: false, error: "Contact form is temporarily unavailable." },
			{ status: 500 },
		);
	}

	let body: ContactRequestBody;
	try {
		body = await req.json();
	} catch {
		return NextResponse.json(
			{ success: false, error: "Invalid request body." },
			{ status: 400 },
		);
	}

	const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	let subject: string;
	let html: string;

	if (body.type === "contact") {
		const { firstName, lastName, email, userType, message } = body;
		if (
			!firstName?.trim() ||
			!lastName?.trim() ||
			!email?.trim() ||
			!userType ||
			!message?.trim()
		) {
			return NextResponse.json(
				{ success: false, error: "All fields are required." },
				{ status: 400 },
			);
		}
		if (!emailRegex.test(email)) {
			return NextResponse.json(
				{ success: false, error: "Invalid email address." },
				{ status: 400 },
			);
		}
		subject = "New website enquiry";
		html = `
			<h2>New Website Enquiry</h2>
			<p><strong>First Name:</strong> ${escapeHtml(firstName)}</p>
			<p><strong>Last Name:</strong> ${escapeHtml(lastName)}</p>
			<p><strong>Email:</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>
			<p><strong>User Type:</strong> ${escapeHtml(USER_TYPE_LABELS[userType] ?? userType)}</p>
			<hr />
			<p><strong>Message:</strong></p>
			<p>${escapeHtml(message).replace(/\n/g, "<br />")}</p>
		`;
	} else if (body.type === "contact-sales") {
		const { firstName, lastName, email, company, teamSize, message } = body;
		if (
			!firstName?.trim() ||
			!lastName?.trim() ||
			!email?.trim() ||
			!company?.trim()
		) {
			return NextResponse.json(
				{
					success: false,
					error: "First name, last name, email, and company are required.",
				},
				{ status: 400 },
			);
		}
		if (!emailRegex.test(email)) {
			return NextResponse.json(
				{ success: false, error: "Invalid email address." },
				{ status: 400 },
			);
		}
		subject = "Contact Sales – BuildMatch Business";
		html = `
			<h2>Contact Sales Request</h2>
			<p><strong>First Name:</strong> ${escapeHtml(firstName)}</p>
			<p><strong>Last Name:</strong> ${escapeHtml(lastName)}</p>
			<p><strong>Email:</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>
			<p><strong>Company:</strong> ${escapeHtml(company)}</p>
			${teamSize ? `<p><strong>Team Size:</strong> ${escapeHtml(teamSize)}</p>` : ""}
			${message?.trim() ? `<hr /><p><strong>How can we help?</strong></p><p>${escapeHtml(message).replace(/\n/g, "<br />")}</p>` : ""}
		`;
	} else {
		return NextResponse.json(
			{ success: false, error: "Invalid form type." },
			{ status: 400 },
		);
	}

	try {
		const res = await fetchWithRetry("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${RESEND_API_KEY}`,
			},
			body: JSON.stringify({
				from: RESEND_FROM_EMAIL,
				to: [CONTACT_TO_EMAIL],
				reply_to: body.email,
				subject,
				html,
			}),
		});

		if (!res.ok) {
			const errText = await res.text();
			console.error("[contact] Resend error:", res.status, errText);
			return NextResponse.json(
				{ success: false, error: "Failed to send message. Please try again." },
				{ status: 500 },
			);
		}

		const data = (await res.json()) as {
			id?: string;
			error?: { message?: string };
		};
		if (data?.error) {
			console.error("[contact] Resend returned error:", data.error);
			return NextResponse.json(
				{
					success: false,
					error: data.error?.message ?? "Failed to send message.",
				},
				{ status: 502 },
			);
		}

		return NextResponse.json({ success: true });
	} catch (e) {
		console.error("[contact] Unexpected error:", e);
		return NextResponse.json(
			{ success: false, error: "Failed to send message. Please try again." },
			{ status: 500 },
		);
	}
}

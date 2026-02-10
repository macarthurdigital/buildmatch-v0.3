import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createElement } from "react";
import AdminApplicationSubmitted from "@/emails/AdminApplicationSubmitted";
import { fetchWithRetry } from "@/lib/fetch-with-retry";
import { renderEmail } from "@/emails/render";

const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL || "BuildMatch <hello@macarthurdigital.com.au>";
const ADMIN_EMAIL =
	process.env.ADMIN_EMAIL || "joshua.dicello@macarthurdigital.com.au";

const RECENT_PROFILE_WINDOW_MINUTES = 5;

function getSiteUrl(): string {
	if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
	if (process.env.SITE_URL) return process.env.SITE_URL;
	if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
	return "http://localhost:3000";
}

function getAdminApplicationSubject(role: "builder" | "subcontractor"): string {
	const label = role === "builder" ? "Builder" : "Subcontractor";
	return `New BuildMatch application – ${label}`;
}

export async function POST(req: NextRequest) {
	try {
		if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
			return NextResponse.json(
				{ success: false, error: "Server misconfigured (Supabase)" },
				{ status: 500 },
			);
		}

		if (!RESEND_API_KEY) {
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

		if (!email || !name || !role) {
			return NextResponse.json(
				{ success: false, error: "Missing email, name, or role" },
				{ status: 400 },
			);
		}

		if (role !== "builder" && role !== "subcontractor") {
			return NextResponse.json(
				{ success: false, error: "Invalid role" },
				{ status: 400 },
			);
		}

		const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
			auth: { persistSession: false, autoRefreshToken: false },
			global: { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY } },
		});

		const since = new Date(
			Date.now() - RECENT_PROFILE_WINDOW_MINUTES * 60 * 1000,
		).toISOString();

		const { data: profile, error: profileError } = await admin
			.from("profiles")
			.select("id, email, created_at")
			.eq("email", email)
			.gte("created_at", since)
			.maybeSingle();

		if (profileError || !profile) {
			return NextResponse.json(
				{
					success: false,
					error: "No recent application found for this email",
				},
				{ status: 400 },
			);
		}

		const siteUrl = getSiteUrl().replace(/\/$/, "");
		const subject = getAdminApplicationSubject(role as "builder" | "subcontractor");
		const html = await renderEmail(
			createElement(AdminApplicationSubmitted, {
				applicantName: name,
				applicantEmail: email,
				role: role as "builder" | "subcontractor",
				siteUrl,
			}),
		);

		const res = await fetchWithRetry("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${RESEND_API_KEY}`,
			},
			body: JSON.stringify({
				from: RESEND_FROM_EMAIL,
				to: [ADMIN_EMAIL],
				subject,
				html,
			}),
		});

		if (!res.ok) {
			const errText = await res.text();
			console.error("notify-admin-application Resend error:", res.status, errText);
			return NextResponse.json(
				{ success: false, error: "Failed to send admin email" },
				{ status: 500 },
			);
		}

		const data = await res.json();
		return NextResponse.json({ success: true, data });
	} catch (err: unknown) {
		console.error("notify-admin-application error:", err);
		return NextResponse.json(
			{ success: false, error: "Unexpected error" },
			{ status: 500 },
		);
	}
}

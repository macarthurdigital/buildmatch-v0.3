import { type NextRequest, NextResponse } from "next/server";
import { createElement } from "react";
import InactivityFlagged from "@/emails/InactivityFlagged";
import { renderEmail } from "@/emails/render";
import { fetchWithRetry } from "@/lib/fetch-with-retry";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL || "BuildMatch <onboarding@resend.dev>";
const INTERNAL_EMAIL_SECRET = process.env.INTERNAL_EMAIL_SECRET;

export type InternalEmailType = "inactivity_flagged";

interface InactivityFlaggedBody {
	type: "inactivity_flagged";
	email: string;
	name: string;
	jobTitle: string;
	jobLink: string;
}

type InternalEmailBody = InactivityFlaggedBody;

function getBearer(req: NextRequest): string | null {
	const auth = req.headers.get("Authorization") ?? "";
	const match = auth.match(/^Bearer\s+(.+)$/i);
	return match?.[1] ?? null;
}

export async function POST(req: NextRequest) {
	if (!INTERNAL_EMAIL_SECRET) {
		console.error("INTERNAL_EMAIL_SECRET is not set");
		return NextResponse.json(
			{ success: false, error: "Server misconfigured" },
			{ status: 500 },
		);
	}

	const token = getBearer(req) ?? req.headers.get("x-internal-secret");
	if (token !== INTERNAL_EMAIL_SECRET) {
		return NextResponse.json(
			{ success: false, error: "Unauthorized" },
			{ status: 401 },
		);
	}

	if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) {
		console.error("RESEND_API_KEY or RESEND_FROM_EMAIL not set");
		return NextResponse.json(
			{ success: false, error: "Email service not configured" },
			{ status: 500 },
		);
	}

	let body: InternalEmailBody;
	try {
		body = await req.json();
	} catch {
		return NextResponse.json(
			{ success: false, error: "Invalid JSON body" },
			{ status: 400 },
		);
	}

	if (body.type === "inactivity_flagged") {
		const { email, name, jobTitle, jobLink } = body;
		if (!email || !jobTitle || !jobLink) {
			return NextResponse.json(
				{ success: false, error: "Missing email, jobTitle, or jobLink" },
				{ status: 400 },
			);
		}

		const html = await renderEmail(
			createElement(InactivityFlagged, {
				name: name ?? "there",
				jobTitle,
				jobLink,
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
				to: [email],
				subject: "Action required: Inactivity flagged",
				html,
			}),
		});

		if (!res.ok) {
			const errText = await res.text();
			console.error("[send-internal] Resend error:", res.status, errText);
			return NextResponse.json(
				{ success: false, error: `Failed to send email: ${errText}` },
				{ status: 500 },
			);
		}

		const data = await res.json();
		return NextResponse.json({ success: true, data });
	}

	return NextResponse.json(
		{ success: false, error: "Unsupported internal email type" },
		{ status: 400 },
	);
}

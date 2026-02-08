import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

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
		| "password_reset";
	email: string;
	name: string;
	resetLink?: string;
}

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(email: string): boolean {
	const now = Date.now();
	const key = `email:${email}`;
	const entry = rateLimitMap.get(key);
	if (!entry || now > entry.resetTime) {
		rateLimitMap.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
		return true;
	}
	if (entry.count >= RATE_LIMIT_MAX_REQUESTS) return false;
	entry.count++;
	return true;
}

function getSiteUrl(): string {
	const customDomain =
		Deno.env.get("SITE_URL") || Deno.env.get("NEXT_PUBLIC_SITE_URL");
	if (customDomain) return customDomain.replace(/\/$/, "");
	const vercelUrl = Deno.env.get("VERCEL_URL");
	if (vercelUrl) return `https://${vercelUrl}`;
	return "http://localhost:3000";
}

const handler = async (req: Request): Promise<Response> => {
	if (req.method === "OPTIONS") {
		return new Response(null, { headers: corsHeaders });
	}

	try {
		let body: EmailRequest;
		try {
			body = (await req.json()) as EmailRequest;
		} catch {
			return new Response(
				JSON.stringify({ success: false, error: "Invalid JSON body" }),
				{
					status: 400,
					headers: { ...corsHeaders, "Content-Type": "application/json" },
				},
			);
		}

		const { type, email, name, resetLink } = body;

		if (!type || !email || !name) {
			return new Response(
				JSON.stringify({ success: false, error: "Missing required fields" }),
				{
					status: 400,
					headers: { ...corsHeaders, "Content-Type": "application/json" },
				},
			);
		}

		if (
			![
				"welcome",
				"application_approved",
				"application_rejected",
				"password_reset",
			].includes(type)
		) {
			return new Response(
				JSON.stringify({ success: false, error: "Invalid email type" }),
				{
					status: 400,
					headers: { ...corsHeaders, "Content-Type": "application/json" },
				},
			);
		}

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

		const siteUrl = getSiteUrl();
		const internalSecret = Deno.env.get("INTERNAL_EMAIL_SECRET");
		const authHeader =
			req.headers.get("Authorization") ||
			(internalSecret ? `Bearer ${internalSecret}` : null);

		if (!authHeader) {
			return new Response(
				JSON.stringify({
					success: false,
					error: "Missing Authorization or INTERNAL_EMAIL_SECRET",
				}),
				{
					status: 401,
					headers: { ...corsHeaders, "Content-Type": "application/json" },
				},
			);
		}

		const res = await fetch(`${siteUrl}/api/email`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: authHeader,
			},
			body: JSON.stringify({ type, email, name, resetLink }),
		});

		const text = await res.text();

		return new Response(text, {
			status: res.status,
			headers: {
				"Content-Type": "application/json",
				...corsHeaders,
			},
		});
	} catch (error: unknown) {
		console.error("Error in send-email function:", error);
		return new Response(
			JSON.stringify({ success: false, error: String(error) }),
			{
				status: 500,
				headers: { ...corsHeaders, "Content-Type": "application/json" },
			},
		);
	}
};

serve(handler);

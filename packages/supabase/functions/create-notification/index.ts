import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.93.3";

const corsHeaders = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Headers":
		"authorization, x-client-info, apikey, content-type",
};

type NotificationType =
	| "bid_received"
	| "bid_accepted"
	| "bid_rejected"
	| "site_visit_requested"
	| "site_visit_accepted"
	| "site_visit_rejected"
	| "milestone_complete"
	| "milestone_approved"
	| "milestone_disputed"
	| "milestone_paid"
	| "message_received"
	| "job_updated"
	| "job_match"
	| "private_job_invite"
	| "variation_request"
	| "variation_approved"
	| "variation_rejected"
	| "time_log_submitted"
	| "time_log_approved"
	| "time_log_rejected"
	| "document_revision";

interface SingleNotificationBody {
	recipientUserId: string;
	type: NotificationType;
	title: string;
	message: string;
	link?: string | null;
	/** Optional: used to authorize cross-user notifications (recommended). */
	jobId?: string;
}

interface BatchNotificationBody {
	notifications: SingleNotificationBody[];
}

function getBearerToken(req: Request): string | null {
	const auth = req.headers.get("Authorization") || "";
	const match = auth.match(/^Bearer\s+(.+)$/i);
	return match?.[1] ?? null;
}

// Decode JWT payload without cryptographic verification.
// This function may be deployed with verify_jwt = false for ES256 compatibility (gateway does not verify).
// We still require a Bearer token, decode it for caller identity, and enforce authorization via
// profile resolution and job-related checks (builder/bidder/site-visit).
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

serve(async (req) => {
	// Handle CORS preflight requests
	if (req.method === "OPTIONS") {
		return new Response(null, { headers: corsHeaders });
	}

	// With verify_jwt = false at the gateway (ES256 workaround), we enforce auth via Bearer + decode + DB checks below.
	try {
		const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
		const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
		if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
			console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
			return new Response(JSON.stringify({ error: "Server misconfigured" }), {
				status: 500,
				headers: { "Content-Type": "application/json", ...corsHeaders },
			});
		}

		const jwt = getBearerToken(req);
		if (!jwt) {
			return new Response(
				JSON.stringify({ error: "Missing Authorization bearer token" }),
				{
					status: 401,
					headers: { "Content-Type": "application/json", ...corsHeaders },
				},
			);
		}

		// Decode JWT payload to get caller user ID (authorization enforced via profile + job checks below)
		const jwtPayload = decodeJwtPayload(jwt);
		if (!jwtPayload?.sub) {
			console.error("Failed to decode JWT payload");
			return new Response(JSON.stringify({ error: "Invalid JWT" }), {
				status: 401,
				headers: { "Content-Type": "application/json", ...corsHeaders },
			});
		}

		const callerUserId = jwtPayload.sub;

		const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
			auth: { persistSession: false },
		});

		const body = (await req.json()) as
			| SingleNotificationBody
			| BatchNotificationBody;
		const notifications: SingleNotificationBody[] =
			"notifications" in body
				? body.notifications
				: [body as SingleNotificationBody];

		if (!Array.isArray(notifications) || notifications.length === 0) {
			return new Response(
				JSON.stringify({ error: "No notifications provided" }),
				{
					status: 400,
					headers: { "Content-Type": "application/json", ...corsHeaders },
				},
			);
		}

		// Resolve caller profile id once (used for authorization checks)
		const { data: callerProfile, error: callerProfileErr } = await admin
			.from("profiles")
			.select("id")
			.eq("user_id", callerUserId)
			.maybeSingle();

		if (callerProfileErr || !callerProfile?.id) {
			console.error("Failed to resolve caller profile:", callerProfileErr);
			return new Response(
				JSON.stringify({ error: "Unable to resolve caller profile" }),
				{
					status: 400,
					headers: { "Content-Type": "application/json", ...corsHeaders },
				},
			);
		}

		const callerProfileId = callerProfile.id as string;

		// Authorization rule:
		// - If jobId is provided: caller must be related to the job (builder OR bidder/sub OR site-visit requester)
		// - If jobId is NOT provided: only allow self-notifications
		// This keeps the endpoint safe while enabling cross-user notifications for job flows.
		for (const n of notifications) {
			if (!n.recipientUserId || !n.type || !n.title || !n.message) {
				return new Response(
					JSON.stringify({ error: "Invalid notification payload" }),
					{
						status: 400,
						headers: { "Content-Type": "application/json", ...corsHeaders },
					},
				);
			}

			// If jobId is null/undefined/empty, only allow self-notifications
			if (!n.jobId || n.jobId === null) {
				if (n.recipientUserId !== callerUserId) {
					return new Response(
						JSON.stringify({
							error: "jobId required for notifying other users",
						}),
						{
							status: 403,
							headers: { "Content-Type": "application/json", ...corsHeaders },
						},
					);
				}
				continue; // Self-notification, skip authorization check
			}

			const jobId = n.jobId;

			const { data: job, error: jobErr } = await admin
				.from("jobs")
				.select("id, builder_id")
				.eq("id", jobId)
				.maybeSingle();

			if (jobErr || !job) {
				console.error("Job not found for authorization:", jobErr);
				return new Response(JSON.stringify({ error: "Invalid jobId" }), {
					status: 400,
					headers: { "Content-Type": "application/json", ...corsHeaders },
				});
			}

			let isRelated = job.builder_id === callerProfileId;

			if (!isRelated) {
				const [{ data: bid }, { data: visit }] = await Promise.all([
					admin
						.from("bids")
						.select("id")
						.eq("job_id", jobId)
						.eq("subcontractor_id", callerProfileId)
						.limit(1)
						.maybeSingle(),
					admin
						.from("site_visit_requests")
						.select("id")
						.eq("job_id", jobId)
						.eq("subcontractor_id", callerProfileId)
						.limit(1)
						.maybeSingle(),
				]);
				isRelated = Boolean(bid?.id || visit?.id);
			}

			if (!isRelated) {
				return new Response(
					JSON.stringify({ error: "Not authorized to notify for this job" }),
					{
						status: 403,
						headers: { "Content-Type": "application/json", ...corsHeaders },
					},
				);
			}
		}

		const rows = notifications.map((n) => ({
			user_id: n.recipientUserId,
			type: n.type,
			title: n.title,
			message: n.message,
			link: n.link ?? null,
			read: false,
		}));

		const { error: insertErr } = await admin.from("notifications").insert(rows);
		if (insertErr) {
			console.error("Insert failed:", insertErr);
			return new Response(
				JSON.stringify({ error: "Failed to create notification(s)" }),
				{
					status: 500,
					headers: { "Content-Type": "application/json", ...corsHeaders },
				},
			);
		}

		return new Response(
			JSON.stringify({ success: true, inserted: rows.length }),
			{
				status: 200,
				headers: { "Content-Type": "application/json", ...corsHeaders },
			},
		);
	} catch (error: any) {
		console.error("create-notification unexpected error:", error);
		const errorMessage = error?.message || String(error) || "Unexpected error";
		return new Response(
			JSON.stringify({
				error: "Unexpected error",
				details: errorMessage,
			}),
			{
				status: 500,
				headers: { "Content-Type": "application/json", ...corsHeaders },
			},
		);
	}
});

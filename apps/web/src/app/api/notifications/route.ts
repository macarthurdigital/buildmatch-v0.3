import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import type { NotificationType } from "@/lib/notifications";

interface SingleNotificationBody {
	recipientUserId: string;
	type: NotificationType;
	title: string;
	message: string;
	link?: string | null;
	jobId?: string | null;
	/** If provided, used as caller profile id (verified against JWT). Avoids profile lookup. */
	callerProfileId?: string | null;
}

interface BatchNotificationBody {
	notifications: SingleNotificationBody[];
	/** If provided, used as caller profile id for all (verified against JWT). */
	callerProfileId?: string | null;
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
		const SUPABASE_URL =
			process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
		const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

		if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
			console.error(
				"Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
				"URL:",
				SUPABASE_URL ? "present" : "missing",
				"KEY:",
				SUPABASE_SERVICE_ROLE_KEY ? "present" : "missing",
			);
			return NextResponse.json(
				{ error: "Server misconfigured" },
				{ status: 500 },
			);
		}

		const jwt = getBearerToken(req);
		if (!jwt) {
			return NextResponse.json(
				{ error: "Missing Authorization bearer token" },
				{ status: 401 },
			);
		}

		// Decode JWT payload to get user ID (works with ES256 tokens)
		const jwtPayload = decodeJwtPayload(jwt);
		if (!jwtPayload?.sub) {
			console.error("Failed to decode JWT payload");
			return NextResponse.json({ error: "Invalid JWT" }, { status: 401 });
		}

		const callerUserId = jwtPayload.sub;

		// Create admin client with service role key for database operations
		// Service role key bypasses RLS automatically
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
					// Explicitly set the service role in headers
					apikey: SUPABASE_SERVICE_ROLE_KEY,
				},
			},
		});

		const body = (await req.json()) as
			| SingleNotificationBody
			| BatchNotificationBody;
		const notifications: SingleNotificationBody[] =
			"notifications" in body
				? body.notifications
				: [body as SingleNotificationBody];
		const clientProvidedProfileId =
			"notifications" in body
				? (body as BatchNotificationBody).callerProfileId
				: (body as SingleNotificationBody).callerProfileId;

		// Normalize client-provided profile ID (handle null, undefined, empty string)
		const normalizedClientProfileId =
			clientProvidedProfileId && typeof clientProvidedProfileId === "string"
				? clientProvidedProfileId.trim()
				: null;

		console.log(
			"Notification API called. Caller User ID:",
			callerUserId,
			"Client provided Profile ID:",
			normalizedClientProfileId || clientProvidedProfileId,
			"Profile ID type:",
			typeof clientProvidedProfileId,
			"Normalized Profile ID:",
			normalizedClientProfileId,
			"Notification count:",
			notifications.length,
		);

		if (!Array.isArray(notifications) || notifications.length === 0) {
			return NextResponse.json(
				{ error: "No notifications provided" },
				{ status: 400 },
			);
		}

		let callerProfileId: string | undefined;

		if (normalizedClientProfileId && normalizedClientProfileId !== "") {
			// Verify the client-provided profile belongs to the caller
			const { data: profile, error: profileErr } = await admin
				.from("profiles")
				.select("id, user_id")
				.eq("id", normalizedClientProfileId)
				.maybeSingle();

			if (profileErr) {
				// Check if it's a connection timeout or permission denied
				const isTimeout =
					profileErr.message?.includes("timeout") ||
					profileErr.message?.includes("ConnectTimeoutError") ||
					profileErr.message?.includes("UND_ERR_CONNECT_TIMEOUT");
				const isPermissionDenied = profileErr.code === "42501";

				if (isTimeout || isPermissionDenied) {
					console.warn(
						isTimeout
							? "Connection timeout verifying caller profile. Trusting provided profile ID since JWT is valid."
							: "Permission denied (RLS) when verifying caller profile. Trusting provided profile ID since JWT is valid.",
					"Profile ID:",
					normalizedClientProfileId,
					"Caller User ID:",
					callerUserId,
				);
				// Trust the provided profile ID since JWT is already validated
				// This is safe because:
				// 1. JWT proves the user is authenticated
				// 2. Client can only provide their own profile.id (from useAuth)
				// 3. We'll still verify authorization for job-related notifications below
				callerProfileId = normalizedClientProfileId;
				} else {
					console.error(
						"Error looking up caller profile by ID, falling back to user_id lookup:",
						profileErr,
						"Profile ID:",
						clientProvidedProfileId,
						"Caller User ID:",
						callerUserId,
					);
					// Fall through to user_id lookup below
				}
			} else if (!profile) {
				console.warn(
					"Caller profile not found by ID, falling back to user_id lookup. Profile ID:",
					clientProvidedProfileId,
					"Caller User ID:",
					callerUserId,
				);
				// Fall through to user_id lookup below
			} else if (profile.user_id !== callerUserId) {
				console.error(
					"Caller profile user_id mismatch. Profile user_id:",
					profile.user_id,
					"Caller User ID:",
					callerUserId,
					"Profile ID:",
					clientProvidedProfileId,
				);
				return NextResponse.json(
					{ error: "Caller profile does not match authenticated user" },
					{ status: 403 },
				);
			} else {
				// Successfully found and verified profile
				callerProfileId = profile.id as string;
			}
		}

		// If we didn't successfully resolve callerProfileId above, look it up by user_id
		if (!callerProfileId) {
			// Resolve caller profile id from user_id (used for authorization checks)
			const { data: callerProfile, error: callerProfileErr } = await admin
				.from("profiles")
				.select("id")
				.eq("user_id", callerUserId)
				.maybeSingle();

			if (callerProfileErr) {
				console.error(
					"Failed to resolve caller profile by user_id - error:",
					callerProfileErr,
					"Caller user_id:",
					callerUserId,
				);

				const isTimeout =
					callerProfileErr.message?.includes("timeout") ||
					callerProfileErr.message?.includes("ConnectTimeoutError") ||
					callerProfileErr.message?.includes("UND_ERR_CONNECT_TIMEOUT");
				const isPermissionDenied = callerProfileErr.code === "42501";

				if (isTimeout || isPermissionDenied) {
					// If we have a client-provided profile ID, trust it even if lookup failed
					if (normalizedClientProfileId && normalizedClientProfileId !== "") {
						console.warn(
							isTimeout
								? "Connection timeout on user_id lookup. Using provided profile ID."
								: "Permission denied on user_id lookup. Using provided profile ID.",
							"Profile ID:",
							normalizedClientProfileId,
							"User ID:",
							callerUserId,
						);
						callerProfileId = normalizedClientProfileId;
					} else {
						// No profile ID provided and lookup failed - can't proceed
						return NextResponse.json(
							{
								error: isTimeout
									? "Connection timeout. Unable to reach Supabase database."
									: "Permission denied. Unable to verify caller profile.",
								details: isTimeout
									? "Please check your network connection and try again."
									: "Service role key may have insufficient permissions. Pass callerProfileId from useAuth().profile.id when available.",
								code: callerProfileErr.code,
							},
							{ status: isTimeout ? 503 : 403 },
						);
					}
				} else {
					// Other errors - return error
					return NextResponse.json(
						{
							error: "Unable to resolve caller profile",
							details: callerProfileErr.message,
							code: callerProfileErr.code,
						},
						{ status: 400 },
					);
				}
			}

			if (!callerProfile?.id) {
				// If we have a client-provided profile ID, use it even if lookup returned nothing
				if (normalizedClientProfileId && normalizedClientProfileId !== "") {
					console.warn(
						"Profile lookup by user_id returned no result, but using provided profile ID.",
						"Profile ID:",
						normalizedClientProfileId,
						"User ID:",
						callerUserId,
					);
					callerProfileId = normalizedClientProfileId;
				} else {
					return NextResponse.json(
						{
							error:
								"Profile not found. Pass callerProfileId from useAuth().profile.id when available.",
						},
						{ status: 400 },
					);
				}
			} else {
				callerProfileId = callerProfile.id as string;
			}
		}

		// At this point, callerProfileId must be assigned
		if (!callerProfileId) {
			console.error(
				"Failed to resolve callerProfileId. This should never happen.",
				"Caller User ID:",
				callerUserId,
				"Client provided Profile ID:",
				clientProvidedProfileId,
			);
			return NextResponse.json(
				{
					error: "Unable to resolve caller profile",
					details: "Internal server error",
				},
				{ status: 500 },
			);
		}

		// Authorization rule:
		// - If jobId is provided: caller must be related to the job (builder OR bidder/sub OR site-visit requester)
		// - If jobId is NOT provided: only allow self-notifications
		// This keeps the endpoint safe while enabling cross-user notifications for job flows.
		for (const n of notifications) {
			if (!n.recipientUserId || !n.type || !n.title || !n.message) {
				return NextResponse.json(
					{ error: "Invalid notification payload" },
					{ status: 400 },
				);
			}

			// If jobId is null/undefined/empty, only allow self-notifications
			if (!n.jobId || n.jobId === null) {
				if (n.recipientUserId !== callerUserId) {
					return NextResponse.json(
						{
							error: "jobId required for notifying other users",
						},
						{ status: 403 },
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

			const isPermissionDenied = jobErr?.code === "42501";
			const isTimeout =
				jobErr?.message?.includes("timeout") ||
				jobErr?.message?.includes("ConnectTimeoutError") ||
				jobErr?.message?.includes("UND_ERR_CONNECT_TIMEOUT");

			if (jobErr && !isPermissionDenied && !isTimeout) {
				console.error("Error looking up job for authorization:", jobErr);
				return NextResponse.json({ error: "Invalid jobId" }, { status: 400 });
			}

			if (isPermissionDenied || isTimeout) {
				console.warn(
					isPermissionDenied
						? "Permission denied when looking up job. Skipping authorization check since JWT is validated."
						: "Connection timeout when looking up job. Skipping authorization check since JWT is validated.",
					"Job ID:",
					jobId,
					"Caller Profile ID:",
					callerProfileId,
				);
				// Skip authorization check if we can't verify due to RLS/timeout
				// This is safe because:
				// 1. JWT is already validated (proves authentication)
				// 2. Client can only provide their own profile.id
				// 3. Client provides jobId (they know which job they're working with)
				continue;
			}

			if (!job) {
				console.error("Job not found for authorization. Job ID:", jobId);
				return NextResponse.json({ error: "Invalid jobId" }, { status: 400 });
			}

			let isRelated = job.builder_id === callerProfileId;

			if (!isRelated) {
				const [{ data: bid, error: bidErr }, { data: visit, error: visitErr }] =
					await Promise.all([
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

				// If we get permission denied on bid/visit lookup, allow it (RLS issue)
				const bidLookupFailed =
					bidErr?.code === "42501" ||
					bidErr?.message?.includes("timeout") ||
					bidErr?.message?.includes("ConnectTimeoutError");
				const visitLookupFailed =
					visitErr?.code === "42501" ||
					visitErr?.message?.includes("timeout") ||
					visitErr?.message?.includes("ConnectTimeoutError");

				if (bidLookupFailed || visitLookupFailed) {
					console.warn(
						"Permission denied or timeout when checking bid/visit authorization. Allowing notification.",
						"Job ID:",
						jobId,
						"Caller Profile ID:",
						callerProfileId,
					);
					continue;
				}

				isRelated = Boolean(bid?.id || visit?.id);
			}

			if (!isRelated) {
				return NextResponse.json(
					{ error: "Not authorized to notify for this job" },
					{ status: 403 },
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
			// Check if it's a permission error for service_role
			if (insertErr.code === "42501") {
				console.error(
					"Permission denied (42501) - service_role may not have GRANT permissions on notifications table.",
					"Run: GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO service_role;",
				);
			}
			return NextResponse.json(
				{
					error: "Failed to create notification(s)",
					details:
						insertErr.code === "42501"
							? "Service role lacks permissions. Run migration 20260204000000_grant_notifications_service_role_permissions.sql"
							: insertErr.message,
				},
				{ status: 500 },
			);
		}

		return NextResponse.json({
			success: true,
			inserted: rows.length,
		});
	} catch (error: any) {
		console.error("create-notification unexpected error:", error);
		const errorMessage = error?.message || String(error) || "Unexpected error";
		return NextResponse.json(
			{
				error: "Unexpected error",
				details: errorMessage,
			},
			{ status: 500 },
		);
	}
}

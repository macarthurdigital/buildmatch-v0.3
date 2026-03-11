import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import type { Database } from "@/integrations/supabase/types";
import { createFetchWithTimeout } from "@/lib/supabase-api";
import { sendTransactionalEmail } from "@/lib/transactional-email";

const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Delay for free subs to receive notifications (24 hours)
const FREE_SUB_DELAY_HOURS = 24;

interface NotifyMatchingSubsRequest {
	job_id: string;
	trade_type: string;
	job_title: string;
	builder_id: string;
	suburb?: string | null;
	state?: string | null;
	is_private?: boolean;
	invited_sub_ids?: string[] | null;
	/** If provided, used as caller profile id (verified against JWT). Avoids profile lookup. */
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

/**
 * Creates notifications for profiles using the notifications API
 * @param admin - Supabase admin client
 * @param profiles - Array of profiles with user_id
 * @param notificationData - Notification data to send
 * @returns Number of notifications created
 */
async function createNotificationsForProfiles(
	admin: SupabaseClient<Database>,
	profiles: Array<{ user_id: string }>,
	notificationData: {
		type: string;
		title: string;
		message: string;
		link: string;
	},
): Promise<number> {
	if (profiles.length === 0) return 0;

	const rows = profiles.map((profile) => ({
		user_id: profile.user_id,
		type: notificationData.type,
		title: notificationData.title,
		message: notificationData.message,
		link: notificationData.link,
		read: false,
	}));

	const { error } = await admin.from("notifications").insert(rows);
	if (error) {
		console.error("Error creating notifications:", error);
		throw error;
	}

	return rows.length;
}

export async function POST(req: NextRequest) {
	try {
		if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
			console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
			return NextResponse.json(
				{ success: false, error: "Server misconfigured" },
				{ status: 500 },
			);
		}

		const jwt = getBearerToken(req);
		if (!jwt) {
			return NextResponse.json(
				{ success: false, error: "Missing Authorization bearer token" },
				{ status: 401 },
			);
		}

		// Decode JWT payload to get user ID
		const jwtPayload = decodeJwtPayload(jwt);
		if (!jwtPayload?.sub) {
			console.error("Failed to decode JWT payload");
			return NextResponse.json(
				{ success: false, error: "Invalid JWT" },
				{ status: 401 },
			);
		}

		const callerUserId = jwtPayload.sub;

		const admin = createClient<Database>(
			SUPABASE_URL,
			SUPABASE_SERVICE_ROLE_KEY,
			{
				auth: {
					persistSession: false,
					autoRefreshToken: false,
				},
				db: {
					schema: "public",
				},
				global: {
					fetch: createFetchWithTimeout(),
					headers: {
						apikey: SUPABASE_SERVICE_ROLE_KEY,
					},
				},
			},
		);

		const body: NotifyMatchingSubsRequest = await req.json();
		const {
			job_id,
			trade_type,
			job_title,
			builder_id,
			suburb,
			state,
			is_private = false,
			invited_sub_ids = [],
			callerProfileId,
		} = body;

		// Validate required fields
		if (!job_id || !trade_type || !job_title || !builder_id) {
			return NextResponse.json(
				{ success: false, error: "Missing required fields" },
				{ status: 400 },
			);
		}

		// Resolve caller profile id
		let callerProfileIdResolved: string;

		if (callerProfileId) {
			// Verify the client-provided profile belongs to the caller
			const { data: profile, error: profileErr } = await admin
				.from("profiles")
				.select("id, user_id")
				.eq("id", callerProfileId)
				.maybeSingle();

			if (profileErr || !profile) {
				// Fallback: resolve by user_id and accept if that profile id matches callerProfileId
				const { data: byUser, error: byUserErr } = await admin
					.from("profiles")
					.select("id")
					.eq("user_id", callerUserId)
					.maybeSingle();
				if (!byUserErr && byUser?.id === callerProfileId) {
					callerProfileIdResolved = byUser.id as string;
				} else {
					return NextResponse.json(
						{ success: false, error: "Invalid caller profile" },
						{ status: 400 },
					);
				}
			} else {
				if (profile.user_id !== callerUserId) {
					return NextResponse.json(
						{
							success: false,
							error: "Caller profile does not match authenticated user",
						},
						{ status: 403 },
					);
				}
				callerProfileIdResolved = profile.id as string;
			}
		} else {
			// Resolve caller profile id from user_id
			const { data: callerProfile, error: callerProfileErr } = await admin
				.from("profiles")
				.select("id")
				.eq("user_id", callerUserId)
				.maybeSingle();

			if (callerProfileErr || !callerProfile?.id) {
				console.error("Failed to resolve caller profile:", callerProfileErr);
				return NextResponse.json(
					{
						success: false,
						error:
							"Unable to resolve caller profile. Pass callerProfileId from useAuth().profile.id when available.",
					},
					{ status: 400 },
				);
			}
			callerProfileIdResolved = callerProfile.id as string;
		}

		// Authorization: Verify caller is the job builder
		if (callerProfileIdResolved !== builder_id) {
			return NextResponse.json(
				{ success: false, error: "Not authorized to notify for this job" },
				{ status: 403 },
			);
		}

		const locationText =
			suburb && state ? ` in ${suburb}, ${state}` : state ? ` in ${state}` : "";
		const tradeLabel = trade_type.replace(/_/g, " ");

		console.log(
			`[notify-matching-subs] Processing job ${job_id} for trade ${trade_type}, is_private: ${is_private}`,
		);

		// PRIVATE JOB: Only notify invited subcontractors
		if (is_private && invited_sub_ids && invited_sub_ids.length > 0) {
			console.log(
				`[notify-matching-subs] Private job - notifying ${invited_sub_ids.length} invited subs`,
			);

			const { data: invitedProfiles, error: profilesError } = await admin
				.from("profiles")
				.select("id, user_id")
				.in("id", invited_sub_ids);

			if (profilesError) {
				console.error(
					"[notify-matching-subs] Error fetching invited profiles:",
					profilesError,
				);
				return NextResponse.json(
					{ success: false, error: "Failed to fetch invited profiles" },
					{ status: 500 },
				);
			}

			if (invitedProfiles && invitedProfiles.length > 0) {
				const notifData = {
					type: "private_job_invite" as const,
					title: "Private Job Invitation",
					message: `You've been invited to bid on "${job_title}"${locationText}. This is an exclusive invitation from a builder you've worked with.`,
					link: `/subcontractor/jobs/${job_id}`,
				};
				const immediateCount = await createNotificationsForProfiles(
					admin,
					invitedProfiles,
					notifData,
				);
				for (const profile of invitedProfiles) {
					try {
						await sendTransactionalEmail(admin, {
							recipientUserId: profile.user_id,
							type: notifData.type,
							title: notifData.title,
							message: notifData.message,
							link: notifData.link,
						});
					} catch (e) {
						console.error("[notify-matching-subs] Email failed:", e);
					}
				}

				console.log(
					`[notify-matching-subs] Sent ${immediateCount} private job invitations`,
				);

				return NextResponse.json({
					success: true,
					is_private: true,
					immediate_notified: immediateCount,
					delayed_scheduled: 0,
					breakdown: {
						invited_contacts: invited_sub_ids.length,
					},
				});
			}

			return NextResponse.json({
				success: true,
				is_private: true,
				immediate_notified: 0,
				delayed_scheduled: 0,
			});
		}

		// PUBLIC JOB: Find matching subcontractors

		// 1. Get builder's preferred contacts (they always get notified immediately)
		const { data: preferredContacts, error: preferredError } = await admin
			.from("preferred_contacts")
			.select("subcontractor_id")
			.eq("builder_id", builder_id);

		if (preferredError) {
			console.error(
				"[notify-matching-subs] Error fetching preferred contacts:",
				preferredError,
			);
		}

		const preferredSubIds = new Set(
			(preferredContacts || []).map((pc) => pc.subcontractor_id),
		);
		console.log(
			`[notify-matching-subs] Found ${preferredSubIds.size} preferred contacts`,
		);

		// 2. Find approved subcontractors with matching trade
		const { data: matchingSubs, error: subsError } = await admin
			.from("subcontractor_profiles")
			.select("profile_id, trades, service_areas")
			.eq("application_status", "approved")
			.contains("trades", [trade_type]);

		if (subsError) {
			console.error(
				"[notify-matching-subs] Error fetching matching subs:",
				subsError,
			);
			return NextResponse.json(
				{ success: false, error: "Failed to fetch matching subcontractors" },
				{ status: 500 },
			);
		}

		console.log(
			`[notify-matching-subs] Found ${matchingSubs?.length || 0} subs with matching trade`,
		);

		// 3. Check which of these have premium subscriptions
		const profileIds = matchingSubs?.map((s) => s.profile_id) || [];

		const { data: premiumSubs, error: premiumError } = await admin
			.from("subscriptions")
			.select("profile_id")
			.in("profile_id", profileIds)
			.eq("status", "active")
			.gte("current_period_end", new Date().toISOString());

		if (premiumError) {
			console.error(
				"[notify-matching-subs] Error fetching premium subs:",
				premiumError,
			);
		}

		const premiumSubIds = new Set((premiumSubs || []).map((s) => s.profile_id));
		console.log(
			`[notify-matching-subs] Found ${premiumSubIds.size} premium subscribers`,
		);

		// 4. Categorize subs for notification timing
		const immediateNotifyIds = new Set<string>();
		const delayedNotifyIds = new Set<string>();

		for (const sub of matchingSubs || []) {
			// Skip the builder themselves
			if (sub.profile_id === builder_id) continue;

			if (
				preferredSubIds.has(sub.profile_id) ||
				premiumSubIds.has(sub.profile_id)
			) {
				// Preferred contacts and premium subs get immediate notification
				immediateNotifyIds.add(sub.profile_id);
			} else {
				// Free subs get delayed notification
				delayedNotifyIds.add(sub.profile_id);
			}
		}

		console.log(
			`[notify-matching-subs] Immediate: ${immediateNotifyIds.size}, Delayed: ${delayedNotifyIds.size}`,
		);

		// 5. Send immediate notifications to premium/preferred subs
		let immediateCount = 0;
		if (immediateNotifyIds.size > 0) {
			const { data: immediateProfiles, error: profilesError } = await admin
				.from("profiles")
				.select("id, user_id")
				.in("id", Array.from(immediateNotifyIds));

			if (profilesError) {
				console.error(
					"[notify-matching-subs] Error fetching immediate profiles:",
					profilesError,
				);
			} else if (immediateProfiles && immediateProfiles.length > 0) {
				const notifData = {
					type: "job_match" as const,
					title: "New Job Match",
					message: `A new ${tradeLabel} job "${job_title}"${locationText} matches your skills. You're seeing this first!`,
					link: `/subcontractor/jobs/${job_id}`,
				};
				immediateCount = await createNotificationsForProfiles(
					admin,
					immediateProfiles,
					notifData,
				);
				for (const profile of immediateProfiles) {
					try {
						await sendTransactionalEmail(admin, {
							recipientUserId: profile.user_id,
							type: notifData.type,
							title: notifData.title,
							message: notifData.message,
							link: notifData.link,
						});
					} catch (e) {
						console.error("[notify-matching-subs] Email failed:", e);
					}
				}
			}
		}

		// 6. Schedule delayed notifications for free subs
		let scheduledCount = 0;
		if (delayedNotifyIds.size > 0) {
			const sendAt = new Date();
			sendAt.setHours(sendAt.getHours() + FREE_SUB_DELAY_HOURS);

			const pendingNotifications = Array.from(delayedNotifyIds).map(
				(profileId) => ({
					job_id,
					profile_id: profileId,
					send_at: sendAt.toISOString(),
				}),
			);

			const { error: pendingError } = await admin
				.from("pending_job_notifications")
				.upsert(pendingNotifications, { onConflict: "job_id,profile_id" });

			if (pendingError) {
				console.error(
					"[notify-matching-subs] Error scheduling delayed notifications:",
					pendingError,
				);
			} else {
				scheduledCount = pendingNotifications.length;
			}
		}

		console.log(
			`[notify-matching-subs] Sent ${immediateCount} immediate, scheduled ${scheduledCount} delayed`,
		);

		return NextResponse.json({
			success: true,
			is_private: false,
			immediate_notified: immediateCount,
			delayed_scheduled: scheduledCount,
			breakdown: {
				preferred_contacts: preferredSubIds.size,
				premium_subscribers: premiumSubIds.size,
				free_subs: delayedNotifyIds.size,
				total_matching_trade: matchingSubs?.length || 0,
			},
		});
	} catch (error: any) {
		console.error("[notify-matching-subs] Unexpected error:", error);
		return NextResponse.json(
			{
				success: false,
				error: error.message || "Internal server error",
			},
			{ status: 500 },
		);
	}
}

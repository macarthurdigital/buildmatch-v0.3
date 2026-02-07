import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

export type NotificationType =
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
	| "job_completion_requested"
	| "job_completion_approved"
	| "stripe_dispute_created"
	| "stripe_dispute_updated"
	| "stripe_dispute_closed"
	| "refund_requested"
	| "refund_request_approved"
	| "refund_request_rejected"
	| "refund_adjustment_proposed"
	| "refund_adjustment_declined"
	| "subscription_activated"
	| "subscription_renewed"
	| "subscription_canceled";

interface CreateNotificationParams {
	userId: string;
	type: NotificationType;
	title: string;
	message: string;
	link?: string;
	/** Recommended for cross-user notifications so backend can authorize. */
	jobId?: string;
	/** If provided, sent to API to avoid profile lookup (e.g. from useAuth().profile.id). */
	callerProfileId?: string;
}

export async function createNotification({
	userId,
	type,
	title,
	message,
	link,
	jobId,
	callerProfileId,
}: CreateNotificationParams): Promise<void> {
	try {
		// IMPORTANT: notifications are inserted via backend to avoid RLS issues
		// when notifying another user (e.g. builder -> subcontractor).

		// Get the current session to extract the JWT token
		const {
			data: { session },
		} = await supabase.auth.getSession();

		if (!session?.access_token) {
			throw new Error("Not authenticated");
		}

		const response = await fetch("/api/notifications", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${session.access_token}`,
			},
			body: JSON.stringify({
				recipientUserId: userId,
				type,
				title,
				message,
				link: link || null,
				jobId: jobId || null,
				callerProfileId: callerProfileId || null,
			}),
		});

		if (!response.ok) {
			const errorData = await response.json().catch(() => ({}));
			const errorMessage =
				errorData.error ||
				`Failed to create notification: ${response.statusText}`;
			logger.error("Error creating notification (API):", errorMessage);
			throw new Error(errorMessage);
		}

		const data = await response.json();
		logger.debug("Notification created successfully:", data);
	} catch (error: any) {
		logger.error("Error creating notification:", error);
		if (error?.message) {
			logger.error("Error message:", error.message);
		}
		throw error; // Re-throw so caller knows it failed
	}
}

// Helper to get user_id from profile_id
export async function getUserIdFromProfileId(
	profileId: string,
): Promise<string | null> {
	const { data } = await supabase
		.from("profiles")
		.select("user_id")
		.eq("id", profileId)
		.maybeSingle();

	return data?.user_id || null;
}

// Batch create notifications for multiple users
export async function createNotifications(
	notifications: CreateNotificationParams[],
): Promise<void> {
	try {
		if (notifications.length === 0) return;

		// Get the current session to extract the JWT token
		const {
			data: { session },
		} = await supabase.auth.getSession();

		if (!session?.access_token) {
			throw new Error("Not authenticated");
		}

		// Use first notification's callerProfileId for batch if any
		const batchCallerProfileId = notifications[0]?.callerProfileId ?? null;
		const response = await fetch("/api/notifications", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${session.access_token}`,
			},
			body: JSON.stringify({
				notifications: notifications.map((n) => ({
					recipientUserId: n.userId,
					type: n.type,
					title: n.title,
					message: n.message,
					link: n.link || null,
					jobId: n.jobId || null,
					callerProfileId: n.callerProfileId || null,
				})),
				callerProfileId: batchCallerProfileId,
			}),
		});

		if (!response.ok) {
			const errorData = await response.json().catch(() => ({}));
			const errorMessage =
				errorData.error ||
				`Failed to create notifications: ${response.statusText}`;
			logger.error("Error creating notifications (API):", errorMessage);
			throw new Error(errorMessage);
		}

		const data = await response.json();
		logger.debug("Notifications created successfully:", data);
	} catch (error: any) {
		logger.error("Error creating notifications:", error);
		if (error?.message) {
			logger.error("Error message:", error.message);
		}
		throw error;
	}
}

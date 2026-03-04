import { supabase } from "@/integrations/supabase/client";
import { logger } from "./logger";
import { createNotifications } from "./notifications";
import type { Job } from "./types";

/**
 * Notify bidders that a job they bid on was updated. Uses the notifications API
 * so in-app and email are sent; requires builderProfileId for authorization.
 */
export async function notifyJobBidders(
	bidderIds: string[],
	job: Job,
	updatedFields: string[],
	builderProfileId: string,
): Promise<void> {
	if (bidderIds.length === 0 || !job) return;

	try {
		const { data: bidderProfiles } = await supabase
			.from("profiles")
			.select("user_id")
			.in("id", bidderIds);

		if (!bidderProfiles || bidderProfiles.length === 0) return;

		const message = `The job "${job.title}" that you bid on has been updated. Changes: ${updatedFields.join(", ")}.`;
		const notifications = bidderProfiles.map((bp) => ({
			userId: bp.user_id,
			type: "job_updated" as const,
			title: "Job Updated",
			message,
			link: `/subcontractor/projects/${job.id}`,
			jobId: job.id,
			callerProfileId: builderProfileId,
		}));

		await createNotifications(notifications);
	} catch (error) {
		logger.error("Error notifying bidders:", error);
		// Don't fail the main operation if notifications fail
	}
}

export interface NotifyMatchingSubsParams {
	job_id: string;
	trade_type: string;
	job_title: string;
	builder_id: string;
	suburb?: string | null;
	state?: string | null;
	is_private?: boolean;
	invited_sub_ids?: string[] | null;
	/** If provided, used as caller profile id (from useAuth().profile.id). Avoids profile lookup. */
	callerProfileId?: string | null;
}

export interface NotifyMatchingSubsResponse {
	success: boolean;
	is_private?: boolean;
	immediate_notified: number;
	delayed_scheduled: number;
	breakdown?: {
		invited_contacts?: number;
		preferred_contacts?: number;
		premium_subscribers?: number;
		free_subs?: number;
		total_matching_trade?: number;
	};
	error?: string;
}

/**
 * Notifies matching subcontractors about a new job posting
 * Uses the Next.js API route to handle matching logic and notifications
 * @param params - Job and notification parameters
 * @returns Promise resolving to notification counts and breakdown
 * @throws Error if notification fails
 */
export async function notifyMatchingSubs(
	params: NotifyMatchingSubsParams,
): Promise<NotifyMatchingSubsResponse> {
	try {
		// Get the current session to extract the JWT token
		const {
			data: { session },
		} = await supabase.auth.getSession();

		if (!session?.access_token) {
			throw new Error("Not authenticated");
		}

		const response = await fetch("/api/jobs/notify-matching", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${session.access_token}`,
			},
			body: JSON.stringify({
				job_id: params.job_id,
				trade_type: params.trade_type,
				job_title: params.job_title,
				builder_id: params.builder_id,
				suburb: params.suburb || null,
				state: params.state || null,
				is_private: params.is_private || false,
				invited_sub_ids: params.invited_sub_ids || null,
				callerProfileId: params.callerProfileId || null,
			}),
		});

		if (!response.ok) {
			const errorData = await response.json().catch(() => ({}));
			const errorMessage =
				errorData.error ||
				`Failed to notify matching subs: ${response.statusText}`;
			logger.error("Error notifying matching subs (API):", errorMessage);
			throw new Error(errorMessage);
		}

		const data = await response.json();
		logger.debug("Matching subs notified successfully:", data);
		return data;
	} catch (error: any) {
		logger.error("Error notifying matching subs:", error);
		if (error?.message) {
			logger.error("Error message:", error.message);
		}
		throw error; // Re-throw so caller knows it failed
	}
}

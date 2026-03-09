import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

export const subcontractorSubscriptionQueryKey = [
	"subcontractor",
	"subscription",
] as const;

export interface SubcontractorSubscriptionRow {
	plan_type: string;
	status: string;
	current_period_end: string;
}

export interface SubcontractorSubscriptionStatus {
	hasPremium: boolean;
	subscription: SubcontractorSubscriptionRow | null;
}

export async function fetchSubcontractorSubscription(
	profileId: string,
): Promise<SubcontractorSubscriptionStatus> {
	const { data, error } = await supabase
		.from("subscriptions")
		.select("plan_type, status, current_period_end")
		.eq("profile_id", profileId)
		.eq("status", "active");

	if (error) {
		logger.error("Error fetching subcontractor subscription:", error);
		throw error;
	}

	const now = new Date();
	const activeRows = (data ?? []).filter(
		(row) => new Date(row.current_period_end) > now,
	);

	// Webhook stores subcontractor plan as "subcontractor_premium"; also accept "premium".
	const premiumRow = activeRows.find(
		(row) =>
			row.plan_type === "premium" || row.plan_type === "subcontractor_premium",
	);

	return {
		hasPremium: !!premiumRow,
		subscription: premiumRow ?? (activeRows[0] ?? null),
	};
}

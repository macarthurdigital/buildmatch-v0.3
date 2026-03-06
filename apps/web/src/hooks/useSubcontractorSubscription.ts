import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

const SUBCONTRACTOR_SUBSCRIPTION_STALE_MS = 2 * 60 * 1000; // 2 min, align with auth profile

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
	// Webhook stores subcontractor plan as "subcontractor_premium"; also accept "premium"
	const premiumRow = activeRows.find(
		(row) =>
			row.plan_type === "premium" || row.plan_type === "subcontractor_premium",
	);

	return {
		hasPremium: !!premiumRow,
		subscription: premiumRow ?? (activeRows[0] ?? null),
	};
}

export function useSubcontractorSubscription() {
	const { profile } = useAuth();
	const queryClient = useQueryClient();

	const queryKey =
		profile?.role === "subcontractor" && profile?.id
			? [...subcontractorSubscriptionQueryKey, profile.id] as const
			: [...subcontractorSubscriptionQueryKey, ""] as const;

	const query = useQuery({
		queryKey,
		queryFn: () => fetchSubcontractorSubscription(profile!.id),
		enabled: profile?.role === "subcontractor" && !!profile?.id,
		staleTime: SUBCONTRACTOR_SUBSCRIPTION_STALE_MS,
	});

	const hasPremium = query.data?.hasPremium ?? false;
	const subscription = query.data?.subscription ?? null;
	const loading = query.isLoading;
	const error = query.error ? String(query.error) : null;

	const refresh = () => {
		if (profile?.role === "subcontractor" && profile?.id) {
			return queryClient.invalidateQueries({
				queryKey: [...subcontractorSubscriptionQueryKey, profile.id],
			});
		}
	};

	return {
		hasPremium,
		subscription,
		loading,
		error,
		refresh,
		refetch: query.refetch,
	};
}

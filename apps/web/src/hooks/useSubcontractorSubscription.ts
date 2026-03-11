import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import {
	fetchSubcontractorSubscription,
	subcontractorSubscriptionQueryKey,
} from "@/lib/subscriptions/subcontractor-subscription";

const SUBCONTRACTOR_SUBSCRIPTION_STALE_MS = 2 * 60 * 1000; // 2 min, align with auth profile

export function useSubcontractorSubscription() {
	const { profile } = useAuth();
	const queryClient = useQueryClient();

	const queryKey =
		profile?.role === "subcontractor" && profile?.id
			? ([...subcontractorSubscriptionQueryKey, profile.id] as const)
			: ([...subcontractorSubscriptionQueryKey, ""] as const);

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

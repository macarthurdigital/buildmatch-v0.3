import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { subcontractorKeys } from "@/lib/query-keys";

export interface AcceptedJobForDocuments {
	id: string;
	title: string;
	trade_type: string;
	builder_name: string;
	company_name: string | null;
}

const STALE_TIME_MS = 60 * 1000;

async function fetchAcceptedJobsForDocuments(
	profileId: string,
): Promise<AcceptedJobForDocuments[]> {
	try {
		const { data, error } = await supabase
			.from("bids")
			.select(
				"job_id, job:jobs!inner(id, title, trade_type, status, builder:profiles!jobs_builder_id_fkey(full_name, company_name))",
			)
			.eq("subcontractor_id", profileId)
			.eq("status", "accepted")
			.in("job.status", ["in_progress", "completed"]);

		if (error) throw error;

		return (data || []).map(
			(b: {
				job: {
					id: string;
					title: string;
					trade_type: string;
					builder?: { full_name?: string; company_name?: string | null };
				};
			}) => ({
				id: b.job.id,
				title: b.job.title,
				trade_type: b.job.trade_type,
				builder_name: b.job.builder?.full_name ?? "Unknown",
				company_name: b.job.builder?.company_name ?? null,
			}),
		);
	} catch (err) {
		logger.error("Error fetching accepted jobs for documents:", err);
		throw err;
	}
}

export function useAcceptedJobsForDocuments(profileId: string | undefined) {
	const query = useQuery({
		queryKey: subcontractorKeys.acceptedJobsForDocuments(profileId ?? ""),
		queryFn: () => fetchAcceptedJobsForDocuments(profileId!),
		enabled: !!profileId,
		staleTime: STALE_TIME_MS,
	});

	return {
		jobs: query.data ?? [],
		loading: query.isLoading,
		refetch: query.refetch,
	};
}

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Bid, Job } from "@/lib/types";

export interface SiteVisitInfo {
	job_id: string;
	status: string;
}

export interface BidWithJob extends Bid {
	job: Job & { builder_id: string };
	is_gst_inclusive?: boolean;
}

interface SubcontractorBidsData {
	bids: BidWithJob[];
	isGstRegistered: boolean;
	completedJobCountsByBuilder: Record<string, number>;
	siteVisits: Map<string, SiteVisitInfo>;
}

const STALE_TIME_MS = 60 * 1000;

async function fetchSubcontractorBids(
	profileId: string,
): Promise<SubcontractorBidsData> {
	const [bidsRes, gstRes, acceptedBidsRes, siteVisitsRes] = await Promise.all([
		supabase
			.from("bids")
			.select("*, job:jobs(*)")
			.eq("subcontractor_id", profileId)
			.order("created_at", { ascending: false }),
		supabase
			.from("subcontractor_profiles")
			.select("is_gst_registered")
			.eq("profile_id", profileId)
			.maybeSingle(),
		supabase
			.from("bids")
			.select("job:jobs!inner(builder_id, status)")
			.eq("subcontractor_id", profileId)
			.eq("status", "accepted"),
		supabase
			.from("site_visit_requests")
			.select("job_id, status")
			.eq("subcontractor_id", profileId),
	]);

	if (bidsRes.error) throw bidsRes.error;

	const bids = (bidsRes.data ?? []).filter(
		(b) => (b as BidWithJob).job != null,
	) as BidWithJob[];

	const isGstRegistered =
		(gstRes.data as { is_gst_registered?: boolean } | null)
			?.is_gst_registered ?? false;

	const completedJobCountsByBuilder: Record<string, number> = {};
	(acceptedBidsRes.data ?? []).forEach(
		(bid: { job?: { builder_id: string; status: string } }) => {
			if (bid.job?.status === "completed") {
				const builderId = bid.job.builder_id;
				completedJobCountsByBuilder[builderId] =
					(completedJobCountsByBuilder[builderId] ?? 0) + 1;
			}
		},
	);

	const siteVisits = new Map<string, SiteVisitInfo>();
	(siteVisitsRes.data ?? []).forEach(
		(visit: { job_id: string; status: string }) => {
			siteVisits.set(visit.job_id, {
				job_id: visit.job_id,
				status: visit.status,
			});
		},
	);

	return {
		bids,
		isGstRegistered,
		completedJobCountsByBuilder,
		siteVisits,
	};
}

export function useSubcontractorBids(profileId: string | undefined) {
	const query = useQuery({
		queryKey: ["subcontractor", "bids", profileId ?? ""],
		queryFn: () => fetchSubcontractorBids(profileId!),
		enabled: !!profileId,
		staleTime: STALE_TIME_MS,
	});

	const data = query.data ?? {
		bids: [] as BidWithJob[],
		isGstRegistered: false,
		completedJobCountsByBuilder: {} as Record<string, number>,
		siteVisits: new Map<string, SiteVisitInfo>(),
	};

	return {
		bids: data.bids,
		loading: query.isLoading,
		isGstRegistered: data.isGstRegistered,
		completedJobCountsByBuilder: data.completedJobCountsByBuilder,
		siteVisits: data.siteVisits,
		refetch: query.refetch,
	};
}

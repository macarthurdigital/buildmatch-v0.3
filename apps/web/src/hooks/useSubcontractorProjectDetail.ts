import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { subcontractorKeys } from "@/lib/query-keys";
import type { TradeType } from "@/lib/types";

export interface SubcontractorProjectDetailData {
	jobId: string;
	jobTitle: string;
	tradeType: TradeType;
	location: string;
	status: string;
	bidAmount: number;
	pricingType: string;
	startDate: string | null;
	builderName: string | null;
	builderCompany: string | null;
	builderId: string;
	projectId: string | null;
	projectName: string | null;
	projectAddress: string | null;
}

const STALE_TIME_MS = 60 * 1000;

async function fetchSubcontractorProjectDetail(
	profileId: string,
	jobId: string,
): Promise<SubcontractorProjectDetailData | null> {
	const { data: bid, error: bidError } = await supabase
		.from("bids")
		.select(
			`
			id,
			amount,
			pricing_type,
			jobs (
				id,
				title,
				trade_type,
				location,
				status,
				start_date,
				builder_id,
				project_id,
				builder_projects (
					name,
					address,
					suburb,
					state
				)
			)
		`,
		)
		.eq("subcontractor_id", profileId)
		.eq("status", "accepted")
		.eq("job_id", jobId)
		.maybeSingle();

	if (bidError) throw bidError;
	if (!bid || !bid.jobs) return null;

	const job = bid.jobs as {
		id: string;
		title: string;
		trade_type: TradeType;
		location: string;
		status: string;
		start_date: string | null;
		builder_id: string;
		project_id?: string | null;
		builder_projects?: {
			name: string;
			address: string;
			suburb: string;
			state: string;
		} | null;
	};

	const bp = job.builder_projects;
	const location = bp
		? `${bp.address}, ${bp.suburb}, ${bp.state}`
		: job.location;

	const { data: builder } = await supabase
		.from("profiles")
		.select("id, full_name, company_name")
		.eq("id", job.builder_id)
		.single();

	return {
		jobId: job.id,
		jobTitle: job.title,
		tradeType: job.trade_type,
		location,
		status: job.status,
		bidAmount: bid.amount ?? 0,
		pricingType: (bid.pricing_type as string) ?? "fixed",
		startDate: job.start_date,
		builderName: builder?.full_name ?? null,
		builderCompany: builder?.company_name ?? null,
		builderId: job.builder_id,
		projectId: job.project_id ?? null,
		projectName: bp?.name ?? null,
		projectAddress: bp ? `${bp.address}, ${bp.suburb}, ${bp.state}` : null,
	};
}

export function useSubcontractorProjectDetail(
	jobId: string | undefined,
	profileId: string | undefined,
) {
	const query = useQuery({
		queryKey: subcontractorKeys.project(jobId ?? ""),
		queryFn: () => fetchSubcontractorProjectDetail(profileId!, jobId!),
		enabled: !!jobId && !!profileId,
		staleTime: STALE_TIME_MS,
	});

	return {
		project: query.data ?? null,
		loading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
	};
}

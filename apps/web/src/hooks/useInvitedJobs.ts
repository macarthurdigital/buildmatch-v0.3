import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { TradeType } from "@/lib/types";

export interface InvitedJob {
	id: string;
	title: string;
	description: string;
	trade_type: TradeType;
	location: string;
	budget_min: number;
	budget_max: number;
	status: string;
	created_at: string;
	start_date: string | null;
	builder_name: string | null;
	builder_company: string | null;
	invited_at: string;
}

const STALE_TIME_MS = 60 * 1000;

async function fetchInvitedJobs(profileId: string): Promise<InvitedJob[]> {
	const { data: invites, error } = await supabase
		.from("job_invites")
		.select("job_id, created_at")
		.eq("subcontractor_id", profileId)
		.order("created_at", { ascending: false });

	if (error) throw error;
	if (!invites?.length) return [];

	const inviteJobIds = invites.map((i) => i.job_id);

	const { data: existingBids } = await supabase
		.from("bids")
		.select("job_id")
		.eq("subcontractor_id", profileId)
		.in("job_id", inviteJobIds);

	const biddedJobIds = new Set((existingBids || []).map((b) => b.job_id));
	const pendingInvites = invites.filter((i) => !biddedJobIds.has(i.job_id));
	if (pendingInvites.length === 0) return [];

	const pendingJobIds = pendingInvites.map((i) => i.job_id);

	const { data: jobs, error: jobsError } = await supabase
		.from("jobs")
		.select(
			"id, title, description, trade_type, location, budget_min, budget_max, status, created_at, start_date, builder_id",
		)
		.in("id", pendingJobIds)
		.in("status", ["open", "in_progress"]);

	if (jobsError) throw jobsError;
	if (!jobs?.length) return [];

	const builderIds = [
		...new Set(jobs.map((j) => j.builder_id).filter(Boolean)),
	];
	let builderMap: Record<
		string,
		{ full_name: string | null; company_name: string | null }
	> = {};
	if (builderIds.length > 0) {
		const { data: builders } = await supabase
			.from("profiles")
			.select("id, full_name, company_name")
			.in("id", builderIds);
		if (builders) {
			builderMap = builders.reduce(
				(acc, b) => {
					acc[b.id] = { full_name: b.full_name, company_name: b.company_name };
					return acc;
				},
				{} as Record<
					string,
					{ full_name: string | null; company_name: string | null }
				>,
			);
		}
	}

	const inviteMap = new Map(
		pendingInvites.map((i) => [i.job_id, i.created_at]),
	);

	const mapped: InvitedJob[] = jobs.map((job) => {
		const builder = builderMap[job.builder_id];
		return {
			id: job.id,
			title: job.title,
			description: job.description ?? "",
			trade_type: job.trade_type as TradeType,
			location: job.location ?? "",
			budget_min: job.budget_min ?? 0,
			budget_max: job.budget_max ?? 0,
			status: job.status,
			created_at: job.created_at,
			start_date: job.start_date,
			builder_name: builder?.full_name ?? null,
			builder_company: builder?.company_name ?? null,
			invited_at: inviteMap.get(job.id) ?? job.created_at,
		};
	});

	mapped.sort(
		(a, b) =>
			new Date(b.invited_at).getTime() - new Date(a.invited_at).getTime(),
	);
	return mapped;
}

export function useInvitedJobs(profileId: string | undefined) {
	const query = useQuery({
		queryKey: ["subcontractor", "invitedJobs", profileId ?? ""],
		queryFn: () => fetchInvitedJobs(profileId!),
		enabled: !!profileId,
		staleTime: STALE_TIME_MS,
	});

	return {
		invitedJobs: query.data ?? [],
		loading: query.isLoading,
		refetch: query.refetch,
	};
}

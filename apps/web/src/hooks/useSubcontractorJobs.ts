import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { subcontractorKeys } from "@/lib/query-keys";
import type { TradeType } from "@/lib/types";

export interface JobWithBid {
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
	end_date: string | null;
	bid_amount: number;
	bid_id: string;
	builder_name: string | null;
	builder_company: string | null;
	/** Builder project (site) name when job is linked to a project */
	project_name: string | null;
	/** Builder project (site) address when job is linked to a project */
	project_address: string | null;
}

export interface MilestoneInfo {
	job_id: string;
	total: number;
	completed: number;
	pending_approval: number;
}

const STALE_TIME_MS = 60 * 1000;

async function fetchSubcontractorJobs(profileId: string) {
	try {
		const { data: bids, error } = await supabase
			.from("bids")
			.select(
				`
			id,
			amount,
			jobs!inner (
				id,
				title,
				description,
				trade_type,
				location,
				budget_min,
				budget_max,
				status,
				created_at,
				start_date,
				end_date,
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
			.eq("status", "accepted");

		if (error) throw error;

		if (!bids || bids.length === 0) {
			return {
				activeJobs: [] as JobWithBid[],
				completedJobs: [] as JobWithBid[],
				milestones: {} as Record<string, MilestoneInfo>,
			};
		}

		const builderIds = [
			...new Set(
				bids
					.map((b) => (b.jobs as { builder_id?: string })?.builder_id)
					.filter(Boolean),
			),
		];
		const activeJobIds = bids
			.filter((b) => (b.jobs as { status?: string })?.status === "in_progress")
			.map((b) => (b.jobs as { id: string })?.id);

		const [buildersResult, milestonesResult] = await Promise.all([
			builderIds.length > 0
				? supabase
						.from("profiles")
						.select("id, full_name, company_name")
						.in("id", builderIds)
				: Promise.resolve({ data: [] }),
			activeJobIds.length > 0
				? supabase
						.from("job_milestones")
						.select("id, job_id, status")
						.in("job_id", activeJobIds)
				: Promise.resolve({ data: [] }),
		]);

		const builderMap: Record<
			string,
			{ full_name: string | null; company_name: string | null }
		> = {};
		(buildersResult.data || []).forEach((b) => {
			builderMap[b.id] = {
				full_name: b.full_name,
				company_name: b.company_name,
			};
		});

		const jobs: JobWithBid[] = bids.map((b) => {
			const job = b.jobs as {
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
				end_date: string | null;
				builder_id: string;
				builder_projects?: {
					name: string;
					address: string;
					suburb: string;
					state: string;
				} | null;
			};
			const builder = builderMap[job.builder_id];
			const project = job.builder_projects;
			const project_address = project
				? `${project.address}, ${project.suburb}, ${project.state}`
				: null;
			return {
				id: job.id,
				title: job.title,
				description: job.description,
				trade_type: job.trade_type,
				location: job.location,
				budget_min: job.budget_min,
				budget_max: job.budget_max,
				status: job.status,
				created_at: job.created_at,
				start_date: job.start_date,
				end_date: job.end_date,
				bid_amount: b.amount,
				bid_id: b.id,
				builder_name: builder?.full_name ?? null,
				builder_company: builder?.company_name ?? null,
				project_name: project?.name ?? null,
				project_address,
			};
		});

		const activeJobs = jobs.filter((j) => j.status === "in_progress");
		const completedJobs = jobs.filter((j) => j.status === "completed");

		const milestones: Record<string, MilestoneInfo> = {};
		if (milestonesResult.data) {
			activeJobIds.forEach((jobId) => {
				const jobMilestones = milestonesResult.data.filter(
					(m: { job_id: string }) => m.job_id === jobId,
				);
				milestones[jobId] = {
					job_id: jobId,
					total: jobMilestones.length,
					completed: jobMilestones.filter(
						(m: { status: string }) => m.status === "paid",
					).length,
					pending_approval: jobMilestones.filter(
						(m: { status: string }) => m.status === "pending_approval",
					).length,
				};
			});
		}

		return { activeJobs, completedJobs, milestones };
	} catch (error) {
		logger.error("Error fetching subcontractor jobs:", error);
		throw error;
	}
}

export function useSubcontractorJobs(profileId: string | undefined) {
	const query = useQuery({
		queryKey: subcontractorKeys.jobs(profileId ?? ""),
		queryFn: () => fetchSubcontractorJobs(profileId!),
		enabled: !!profileId,
		staleTime: STALE_TIME_MS,
	});

	const data = query.data ?? {
		activeJobs: [] as JobWithBid[],
		completedJobs: [] as JobWithBid[],
		milestones: {} as Record<string, MilestoneInfo>,
	};

	return {
		activeJobs: data.activeJobs,
		completedJobs: data.completedJobs,
		milestones: data.milestones,
		loading: query.isLoading,
		refresh: query.refetch,
	};
}

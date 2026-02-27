import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface OverdueJobSummary {
	id: string;
	title: string;
}

interface PaymentStatus {
	hasOverduePayments: boolean;
	overdueTimeLogsCount: number;
	overdueMilestonesCount: number;
	overdueJobIds: string[];
	overdueJobs: OverdueJobSummary[];
	canPostJobs: boolean;
	canApproveBids: boolean;
}

export function useBuilderPaymentStatus(profileId: string | undefined) {
	const [status, setStatus] = useState<PaymentStatus>({
		hasOverduePayments: false,
		overdueTimeLogsCount: 0,
		overdueMilestonesCount: 0,
		overdueJobIds: [],
		overdueJobs: [],
		canPostJobs: true,
		canApproveBids: true,
	});
	const [loading, setLoading] = useState(true);

	const checkStatus = useCallback(async () => {
		if (!profileId) {
			setLoading(false);
			return;
		}

		try {
			// Check for overdue time logs (>7 days pending)
			const sevenDaysAgo = new Date();
			sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

			const [timeLogsResult, milestonesResult] = await Promise.all([
				// Count overdue time logs
				supabase
					.from("time_logs")
					.select("id, job_id, jobs!inner(builder_id)", {
						count: "exact",
						head: true,
					})
					.eq("status", "pending")
					.eq("jobs.builder_id", profileId)
					.lt("created_at", sevenDaysAgo.toISOString()),

				// Count overdue milestones
				supabase
					.from("job_milestones")
					.select("id, job_id, jobs!inner(builder_id)", {
						count: "exact",
						head: true,
					})
					.eq("status", "requested")
					.eq("jobs.builder_id", profileId)
					.lt("requested_at", sevenDaysAgo.toISOString()),
			]);

			const overdueTimeLogsCount = timeLogsResult.count || 0;
			const overdueMilestonesCount = milestonesResult.count || 0;
			const hasOverdue = overdueTimeLogsCount > 0 || overdueMilestonesCount > 0;

			let overdueJobIds: string[] = [];
			let overdueJobs: OverdueJobSummary[] = [];

			if (hasOverdue) {
				const [timeLogsData, milestonesData] = await Promise.all([
					supabase
						.from("time_logs")
						.select("job_id, jobs!inner(builder_id)")
						.eq("status", "pending")
						.eq("jobs.builder_id", profileId)
						.lt("created_at", sevenDaysAgo.toISOString()),
					supabase
						.from("job_milestones")
						.select("job_id, jobs!inner(builder_id)")
						.eq("status", "requested")
						.eq("jobs.builder_id", profileId)
						.lt("requested_at", sevenDaysAgo.toISOString()),
				]);

				const timeLogJobIds = (timeLogsData.data ?? [])
					.map((r) => (r as { job_id: string }).job_id)
					.filter(Boolean);
				const milestoneJobIds = (milestonesData.data ?? [])
					.map((r) => (r as { job_id: string }).job_id)
					.filter(Boolean);
				overdueJobIds = [...new Set([...timeLogJobIds, ...milestoneJobIds])];

				if (overdueJobIds.length > 0) {
					const { data: jobsData } = await supabase
						.from("jobs")
						.select("id, title")
						.eq("builder_id", profileId)
						.in("id", overdueJobIds);
					overdueJobs = (jobsData ?? []).map((j) => ({
						id: (j as { id: string }).id,
						title: (j as { title: string }).title || "Untitled job",
					}));
				}
			}

			setStatus({
				hasOverduePayments: hasOverdue,
				overdueTimeLogsCount,
				overdueMilestonesCount,
				overdueJobIds,
				overdueJobs,
				canPostJobs: !hasOverdue,
				canApproveBids: !hasOverdue,
			});
		} catch (error) {
			console.error("Error checking payment status:", error);
		} finally {
			setLoading(false);
		}
	}, [profileId]);

	useEffect(() => {
		checkStatus();
	}, [checkStatus]);

	return { ...status, loading, refresh: checkStatus };
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DisputeDetails } from "@/components/disputes/DisputeStatusCard";
import { supabase } from "@/integrations/supabase/client";
import { adminKeys } from "@/lib/query-keys";

export type AdminDisputeActionType = "mediation" | "arbitration" | "resolve";

export interface AdminDisputeRecord extends DisputeDetails {
	job?: {
		id: string;
		title: string;
	} | null;
	milestone?: {
		id: string;
		title: string;
		amount: number;
	} | null;
	resolver?: {
		full_name: string | null;
		company_name: string | null;
	} | null;
}

export interface AdminDisputeActivityLog {
	id: string;
	event_type: string;
	title: string;
	description: string | null;
	job_id: string | null;
	issue_id: string | null;
	profile_id: string | null;
	metadata: Record<string, unknown> | null;
	created_at: string;
	actor?: {
		full_name: string | null;
		company_name: string | null;
	} | null;
}

async function fetchAdminDisputes(): Promise<AdminDisputeRecord[]> {
	const { data, error } = await supabase
		.from("job_issues")
		.select(
			`
        *,
        reporter:profiles!job_issues_reporter_id_fkey(full_name, company_name),
        reported_party:profiles!job_issues_reported_party_id_fkey(full_name, company_name),
        resolver:profiles!job_issues_resolved_by_fkey(full_name, company_name),
        job:jobs(id, title),
        milestone:job_milestones!job_issues_milestone_id_fkey(id, title, amount)
      `,
		)
		.order("created_at", { ascending: false });

	if (error) {
		throw error;
	}

	return (data ?? []) as unknown as AdminDisputeRecord[];
}

async function fetchAdminDisputeActivityLogs(
	issueId: string,
): Promise<AdminDisputeActivityLog[]> {
	const { data, error } = await supabase
		.from("admin_activity_logs")
		.select(
			`
        *,
        actor:profiles!admin_activity_logs_profile_id_fkey(full_name, company_name)
      `,
		)
		.eq("issue_id", issueId)
		.order("created_at", { ascending: false });

	if (error) {
		throw error;
	}

	return (data ?? []) as unknown as AdminDisputeActivityLog[];
}

async function runAdminDisputeAction(params: {
	disputeId: string;
	actionType: AdminDisputeActionType;
	notes: string;
}) {
	const {
		data: { session },
	} = await supabase.auth.getSession();

	if (!session?.access_token) {
		throw new Error("You must be signed in as an admin to manage disputes.");
	}

	const response = await fetch(`/api/admin/disputes/${params.disputeId}`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${session.access_token}`,
		},
		body: JSON.stringify({
			actionType: params.actionType,
			notes: params.notes,
		}),
	});

	const payload = await response.json().catch(() => ({}));
	if (!response.ok) {
		throw new Error(
			typeof payload?.error === "string"
				? payload.error
				: "Failed to update dispute.",
		);
	}

	return payload;
}

export function useAdminDisputes(selectedDisputeId?: string | null) {
	const queryClient = useQueryClient();

	const disputesQuery = useQuery({
		queryKey: adminKeys.disputes,
		queryFn: fetchAdminDisputes,
		staleTime: 30 * 1000,
	});

	const activityLogsQuery = useQuery({
		queryKey: adminKeys.disputeActivityLogs(selectedDisputeId ?? ""),
		queryFn: () => fetchAdminDisputeActivityLogs(selectedDisputeId!),
		enabled: Boolean(selectedDisputeId),
		staleTime: 15 * 1000,
	});

	const actionMutation = useMutation({
		mutationFn: runAdminDisputeAction,
		onSuccess: async (_, variables) => {
			await queryClient.invalidateQueries({ queryKey: adminKeys.disputes });
			await queryClient.invalidateQueries({
				queryKey: adminKeys.disputeActivityLogs(variables.disputeId),
			});
		},
	});

	return {
		disputes: disputesQuery.data ?? [],
		loading: disputesQuery.isLoading,
		refetch: disputesQuery.refetch,
		activityLogs: activityLogsQuery.data ?? [],
		activityLogsLoading: activityLogsQuery.isLoading,
		runAction: actionMutation.mutateAsync,
		actionPending: actionMutation.isPending,
	};
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { projectKeys } from "@/lib/query-keys";

export interface ProjectSubcontractor {
	id: string;
	full_name: string;
	company_name: string | null;
}

async function fetchProjectSubcontractors(
	projectId: string,
	jobIds?: string[],
): Promise<ProjectSubcontractor[]> {
	let ids: string[];
	if (jobIds?.length) {
		ids = jobIds;
	} else {
		const { data: jobRows, error: jobsError } = await supabase
			.from("jobs")
			.select("id")
			.eq("project_id", projectId);
		if (jobsError) throw jobsError;
		if (!jobRows?.length) return [];
		ids = jobRows.map((j: { id: string }) => j.id);
	}

	const { data: bids, error: bidsError } = await supabase
		.from("bids")
		.select("subcontractor_id")
		.in("job_id", ids)
		.eq("status", "accepted");
	if (bidsError) throw bidsError;
	if (!bids?.length) return [];

	const subIds = [
		...new Set(
			bids.map((b: { subcontractor_id: string }) => b.subcontractor_id),
		),
	];
	const { data: profiles, error: profilesError } = await supabase
		.from("profiles")
		.select("id, full_name, company_name")
		.in("id", subIds);
	if (profilesError) throw profilesError;

	return (profiles ?? []) as ProjectSubcontractor[];
}

export function useProjectSubcontractors(projectId: string, jobIds?: string[]) {
	const query = useQuery({
		queryKey: projectKeys.subcontractors(projectId),
		queryFn: () => fetchProjectSubcontractors(projectId, jobIds),
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	return {
		data: query.data ?? [],
		isLoading: query.isLoading,
		error: query.error,
	};
}

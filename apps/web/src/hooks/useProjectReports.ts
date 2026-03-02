"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { projectKeys } from "@/lib/query-keys";

export interface ProjectReportRow {
	id: string;
	report_month: string;
	status: string;
	generated_type: string;
	share_token: string | null;
	report_data: unknown;
	created_at: string;
}

async function fetchProjectReports(
	projectId: string,
): Promise<ProjectReportRow[]> {
	const { data, error } = await supabase
		.from("project_reports")
		.select("*")
		.eq("project_id", projectId)
		.order("report_month", { ascending: false });
	if (error) throw error;
	return (data ?? []) as ProjectReportRow[];
}

export function useProjectReports(projectId: string) {
	const query = useQuery({
		queryKey: projectKeys.reports(projectId),
		queryFn: () => fetchProjectReports(projectId),
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	return {
		data: query.data ?? [],
		isLoading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
	};
}

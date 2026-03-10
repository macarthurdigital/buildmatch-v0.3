"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { projectKeys } from "@/lib/query-keys";

export interface ProjectDefectRow {
	id: string;
	project_id: string;
	job_id: string | null;
	created_by: string;
	assigned_to: string | null;
	plan_image_url: string;
	pin_x: number;
	pin_y: number;
	pin_page?: number | null;
	title: string;
	description: string | null;
	photos: string[];
	priority: string;
	status: string;
	builder_notes: string | null;
	resolution_notes: string | null;
	resolved_at: string | null;
	resolved_by: string | null;
	created_at: string;
	updated_at: string;
	published_at: string | null;
	markup_url?: string | null;
	creator_name: string | null;
	assignee_name: string | null;
}

type SupabaseRow = Omit<
	ProjectDefectRow,
	"creator_name" | "assignee_name"
> & {
	creator?: { full_name?: string | null } | null;
	assignee?: { full_name?: string | null } | null;
};

export async function fetchProjectDefects(
	projectId: string,
): Promise<ProjectDefectRow[]> {
	const { data, error } = (await (supabase as any)
		.from("project_defects")
		.select(
			`
			*,
			creator:profiles!project_defects_created_by_fkey(full_name),
			assignee:profiles!project_defects_assigned_to_fkey(full_name)
		`,
		)
		.eq("project_id", projectId)
		.order("created_at", { ascending: false })) as {
		data: SupabaseRow[] | null;
		error: Error | null;
	};

	if (error) throw error;

	return (data || []).map((row) => ({
		...row,
		creator_name: row.creator?.full_name ?? null,
		assignee_name: row.assignee?.full_name ?? null,
	}));
}

export function useProjectDefects(projectId: string) {
	const query = useQuery({
		queryKey: projectKeys.defects(projectId),
		queryFn: () => fetchProjectDefects(projectId),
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

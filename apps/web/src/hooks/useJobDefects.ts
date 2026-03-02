"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { jobKeys } from "@/lib/query-keys";
import type { ProjectDefectRow } from "@/hooks/useProjectDefects";

type SupabaseRow = Omit<
	ProjectDefectRow,
	"creator_name" | "assignee_name"
> & {
	creator?: { full_name?: string | null } | null;
	assignee?: { full_name?: string | null } | null;
};

export async function fetchJobDefects(
	jobId: string,
	options?: { publishedOnly?: boolean },
): Promise<ProjectDefectRow[]> {
	let q = (supabase as any)
		.from("project_defects")
		.select(
			`
			*,
			creator:profiles!project_defects_created_by_fkey(full_name),
			assignee:profiles!project_defects_assigned_to_fkey(full_name)
		`,
		)
		.eq("job_id", jobId)
		.order("created_at", { ascending: false });

	if (options?.publishedOnly) {
		q = q.not("published_at", "is", null);
	}

	const { data, error } = (await q) as {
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

export function useJobDefects(
	jobId: string,
	options?: { publishedOnly?: boolean },
) {
	const scope = options?.publishedOnly ? "published" : "all";
	const query = useQuery({
		queryKey: jobKeys.defects(jobId, scope),
		queryFn: () => fetchJobDefects(jobId, options),
		enabled: !!jobId,
		staleTime: 60 * 1000,
	});

	return {
		data: query.data ?? [],
		isLoading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
	};
}

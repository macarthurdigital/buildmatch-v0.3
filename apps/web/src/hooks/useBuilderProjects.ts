"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { builderKeys } from "@/lib/query-keys";
import type { BuilderProject, ProjectDocument } from "@/lib/projectTypes";

export type BuilderProjectWithCount = BuilderProject & { jobs_count: number };

async function fetchBuilderProjects(
	builderId: string,
): Promise<BuilderProjectWithCount[]> {
	const { data: projectsData, error: projectsError } = await supabase
		.from("builder_projects")
		.select("*")
		.eq("builder_id", builderId)
		.order("created_at", { ascending: false });

	if (projectsError) throw projectsError;
	const projects = projectsData ?? [];

	const { data: jobsData, error: jobsError } = await supabase
		.from("jobs")
		.select("project_id")
		.eq("builder_id", builderId);

	if (jobsError) throw jobsError;
	const jobs = jobsData ?? [];

	const countByProjectId = jobs.reduce<Record<string, number>>((acc, row) => {
		const id = (row as { project_id: string }).project_id;
		if (id) acc[id] = (acc[id] ?? 0) + 1;
		return acc;
	}, {});

	return projects.map((project) => ({
		...project,
		status: project.status as "active" | "completed" | "archived",
		plans: (Array.isArray(project.plans)
			? project.plans
			: []) as unknown as ProjectDocument[],
		schedules: (Array.isArray(project.schedules)
			? project.schedules
			: []) as unknown as ProjectDocument[],
		photos: (Array.isArray(project.photos)
			? project.photos
			: []) as unknown as ProjectDocument[],
		receipts: (Array.isArray(project.receipts)
			? project.receipts
			: []) as unknown as ProjectDocument[],
		jobs_count: countByProjectId[project.id] ?? 0,
	})) as BuilderProjectWithCount[];
}

export function useBuilderProjects(builderId: string | undefined) {
	const query = useQuery({
		queryKey: builderKeys.projects(builderId ?? ""),
		queryFn: () => fetchBuilderProjects(builderId!),
		enabled: !!builderId,
		staleTime: 60 * 1000,
	});

	return {
		data: query.data ?? [],
		isLoading: query.isLoading,
		error: query.error,
	};
}

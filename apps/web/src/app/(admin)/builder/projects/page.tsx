"use client";
import { format } from "date-fns";
import {
	Building2,
	ChevronRight,
	FolderOpen,
	MapPin,
	Plus,
	Search,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import PortalLayout from "@/components/portal/PortalLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import type { BuilderProject, ProjectDocument } from "@/lib/projectTypes";

export default function BuilderProjects() {
	const { profile } = useAuth();
	const [projects, setProjects] = useState<
		(BuilderProject & { jobs_count: number })[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [searchTerm, setSearchTerm] = useState("");

	useEffect(() => {
		if (profile) {
			fetchProjects();
		}
	}, [profile]);

	const fetchProjects = async () => {
		if (!profile) return;

		try {
			const { data, error } = await supabase
				.from("builder_projects")
				.select("*")
				.eq("builder_id", profile.id)
				.order("created_at", { ascending: false });

			if (error) throw error;

			// Fetch job counts for each project
			const projectsWithCounts = await Promise.all(
				(data || []).map(async (project) => {
					const { count } = await supabase
						.from("jobs")
						.select("*", { count: "exact", head: true })
						.eq("project_id", project.id);

					const typedProject = {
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
						jobs_count: count || 0,
					};
					return typedProject as BuilderProject & { jobs_count: number };
				}),
			);

			setProjects(projectsWithCounts);
		} catch (error) {
			logger.error("Error fetching projects:", error);
		} finally {
			setLoading(false);
		}
	};

	const filteredProjects = projects.filter((project) => {
		const matchesSearch =
			project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
			project.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
			project.suburb.toLowerCase().includes(searchTerm.toLowerCase());
		return matchesSearch;
	});

	const getStatusBadge = (status: string) => {
		switch (status) {
			case "active":
				return (
					<Badge
						variant="default"
						className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
					>
						Active
					</Badge>
				);
			case "completed":
				return <Badge variant="secondary">Completed</Badge>;
			case "archived":
				return <Badge variant="outline">Archived</Badge>;
			default:
				return null;
		}
	};

	return (
		<PortalLayout type="builder">
			<div className="space-y-6">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h1 className="font-bold text-2xl text-foreground">My Projects</h1>
						<p className="text-muted-foreground">
							Manage your construction projects and group jobs by site
						</p>
					</div>
					<Button asChild>
						<Link href="/builder/projects/new">
							<Plus className="mr-2 h-4 w-4" />
							New Project
						</Link>
					</Button>
				</div>

				{/* Search */}
				<div className="relative max-w-md">
					<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						placeholder="Search projects..."
						value={searchTerm}
						onChange={(e) => setSearchTerm(e.target.value)}
						className="pl-9"
					/>
				</div>

				{/* Projects List */}
				{loading ? (
					<div className="space-y-4">
						{[1, 2, 3].map((i) => (
							<div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />
						))}
					</div>
				) : filteredProjects.length === 0 ? (
					<Card>
						<CardContent className="py-12 text-center">
							<Building2 className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
							<p className="mb-4 text-muted-foreground">
								{projects.length === 0
									? "You haven't created any projects yet"
									: "No projects match your search"}
							</p>
							{projects.length === 0 && (
								<Button asChild>
									<Link href="/builder/projects/new">
										Create Your First Project
									</Link>
								</Button>
							)}
						</CardContent>
					</Card>
				) : (
					<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
						{filteredProjects.map((project) => (
							<Link key={project.id} href={`/builder/projects/${project.id}`}>
								<Card className="h-full cursor-pointer transition-shadow hover:shadow-md">
									<CardHeader className="pb-3">
										<div className="flex items-start justify-between gap-2">
											<div className="flex items-center gap-2">
												<FolderOpen className="h-5 w-5 text-primary" />
												<CardTitle className="line-clamp-1 text-lg">
													{project.name}
												</CardTitle>
											</div>
											{getStatusBadge(project.status)}
										</div>
									</CardHeader>
									<CardContent className="space-y-3">
										<div className="flex items-start gap-2 text-muted-foreground text-sm">
											<MapPin className="mt-0.5 h-4 w-4 shrink-0" />
											<span className="line-clamp-2">
												{project.address}, {project.suburb}, {project.state}
											</span>
										</div>
										<div className="flex items-center justify-between text-sm">
											<span className="text-muted-foreground">
												{project.jobs_count} job
												{project.jobs_count !== 1 ? "s" : ""}
											</span>
											<span className="text-muted-foreground">
												{format(new Date(project.created_at), "MMM d, yyyy")}
											</span>
										</div>
										<div className="flex items-center justify-end">
											<ChevronRight className="h-4 w-4 text-muted-foreground" />
										</div>
									</CardContent>
								</Card>
							</Link>
						))}
					</div>
				)}
			</div>
		</PortalLayout>
	);
}

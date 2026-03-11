"use client";

import {
	AlertTriangle,
	BookOpen,
	Clock,
	DollarSign,
	FileBarChart,
	FileText,
	LayoutDashboard,
	Receipt,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useBuilderProjects } from "@/hooks/useBuilderProjects";
import { supabase } from "@/integrations/supabase/client";
import ProjectDetailTabContent from "./ProjectDetailTabContent";

export default function ProjectDetailClient() {
	const params = useParams();
	const projectId = params?.id as string | undefined;
	const { profile } = useAuth();
	const { data: projects, isLoading: projectsLoading } = useBuilderProjects(
		profile?.id,
	);
	const [jobs, setJobs] = useState<
		{ id: string; title: string; trade_type: string }[]
	>([]);

	const project = projectId
		? projects.find((p) => p.id === projectId)
		: undefined;

	const fetchJobs = useCallback(async () => {
		if (!projectId) return;
		const { data, error } = await supabase
			.from("jobs")
			.select("id, title, trade_type")
			.eq("project_id", projectId)
			.order("title");
		if (error) return;
		setJobs(
			(data ?? []).map((r) => ({
				id: r.id,
				title: r.title ?? "",
				trade_type: r.trade_type ?? "",
			})),
		);
	}, [projectId]);

	useEffect(() => {
		fetchJobs();
	}, [fetchJobs]);

	if (!projectId) {
		return (
			<div className="container py-8">
				<p className="text-muted-foreground">Project not found.</p>
			</div>
		);
	}

	if (projectsLoading || !project) {
		return (
			<div className="container py-8">
				{projectsLoading ? (
					<p className="text-muted-foreground">Loading project…</p>
				) : (
					<p className="text-muted-foreground">Project not found.</p>
				)}
			</div>
		);
	}

	return (
		<div className="container space-y-6 py-8">
			<div>
				<Link
					href="/builder/projects"
					className="mb-2 inline-block text-primary text-sm hover:underline"
				>
					← Back to Projects
				</Link>
				<h1 className="font-bold text-2xl text-foreground">{project.name}</h1>
				<p className="mt-1 text-muted-foreground">
					{project.address}
					{project.suburb ? `, ${project.suburb}` : ""}
					{project.state ? ` ${project.state}` : ""}
				</p>
				<p className="mt-0.5 text-muted-foreground text-sm">
					Project ID: {projectId}
				</p>
			</div>

			<Tabs defaultValue="overview" className="space-y-4">
				<TabsList className="grid w-full max-w-4xl grid-cols-4 gap-1 sm:grid-cols-8">
					<TabsTrigger value="overview" className="flex items-center gap-2">
						<LayoutDashboard className="h-4 w-4" />
						<span className="hidden sm:inline">Overview</span>
					</TabsTrigger>
					<TabsTrigger value="documents" className="flex items-center gap-2">
						<FileText className="h-4 w-4" />
						<span className="hidden sm:inline">Documents</span>
					</TabsTrigger>
					<TabsTrigger value="invoices" className="flex items-center gap-2">
						<Receipt className="h-4 w-4" />
						<span className="hidden sm:inline">Invoices</span>
					</TabsTrigger>
					<TabsTrigger value="defects" className="flex items-center gap-2">
						<AlertTriangle className="h-4 w-4" />
						<span className="hidden sm:inline">Defects</span>
					</TabsTrigger>
					<TabsTrigger value="budget" className="flex items-center gap-2">
						<DollarSign className="h-4 w-4" />
						<span className="hidden sm:inline">Budget</span>
					</TabsTrigger>
					<TabsTrigger value="reports" className="flex items-center gap-2">
						<FileBarChart className="h-4 w-4" />
						<span className="hidden sm:inline">Reports</span>
					</TabsTrigger>
					<TabsTrigger value="site-diary" className="flex items-center gap-2">
						<BookOpen className="h-4 w-4" />
						<span className="hidden sm:inline">Site Diary</span>
					</TabsTrigger>
					<TabsTrigger value="timesheets" className="flex items-center gap-2">
						<Clock className="h-4 w-4" />
						<span className="hidden sm:inline">Timesheets</span>
					</TabsTrigger>
				</TabsList>
				<ProjectDetailTabContent
					project={project}
					projectId={projectId}
					jobs={jobs}
				/>
			</Tabs>
		</div>
	);
}

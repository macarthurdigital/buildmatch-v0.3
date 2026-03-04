"use client";

import {
	Briefcase,
	Building,
	ChevronRight,
	DollarSign,
	FolderOpen,
	MapPin,
	Search,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
	type JobWithBid,
	useSubcontractorJobs,
} from "@/hooks/useSubcontractorJobs";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";

export default function SubcontractorProjectsPage() {
	const { profile } = useAuth();
	const { activeJobs, completedJobs, loading } = useSubcontractorJobs(
		profile?.id,
	);
	const [searchTerm, setSearchTerm] = useState("");

	const projects = useMemo(() => {
		const all: JobWithBid[] = [...activeJobs, ...completedJobs];
		all.sort((a, b) => {
			if (a.status === "in_progress" && b.status !== "in_progress") return -1;
			if (b.status === "in_progress" && a.status !== "in_progress") return 1;
			return (
				new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
			);
		});
		return all;
	}, [activeJobs, completedJobs]);

	const filteredProjects = useMemo(() => {
		if (!searchTerm.trim()) return projects;
		const term = searchTerm.toLowerCase();
		return projects.filter(
			(job) =>
				job.title.toLowerCase().includes(term) ||
				(job.description && job.description.toLowerCase().includes(term)) ||
				job.location.toLowerCase().includes(term) ||
				(job.project_name && job.project_name.toLowerCase().includes(term)) ||
				(job.builder_company &&
					job.builder_company.toLowerCase().includes(term)) ||
				(job.builder_name &&
					job.builder_name.toLowerCase().includes(term)),
		);
	}, [projects, searchTerm]);

	const activeCount = filteredProjects.filter(
		(p) => p.status === "in_progress",
	).length;
	const completedCount = filteredProjects.filter(
		(p) => p.status === "completed",
	).length;

	return (
		<div className="space-y-6">
			<PageHeader
				title="My Projects"
				description="Manage site diaries, documents, photos, and invoices for your jobs"
			/>

			<div className="relative max-w-md">
				<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
				<Input
					placeholder="Search projects..."
					value={searchTerm}
					onChange={(e) => setSearchTerm(e.target.value)}
					className="pl-9"
				/>
			</div>

			{loading ? (
				<>
					<div className="grid grid-cols-2 gap-4 md:grid-cols-3">
						{[1, 2, 3].map((i) => (
							<Skeleton key={i} className="h-20" />
						))}
					</div>
					<div className="space-y-4">
						{[1, 2, 3].map((i) => (
							<Skeleton key={i} className="h-24 w-full" />
						))}
					</div>
				</>
			) : filteredProjects.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<FolderOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No Projects Yet</h3>
						<p className="mb-4 text-muted-foreground">
							Your accepted jobs will appear here as projects.
						</p>
						<Button asChild>
							<Link href="/subcontractor/jobs">Browse Available Jobs</Link>
						</Button>
					</CardContent>
				</Card>
			) : (
				<>
					<div className="grid grid-cols-2 gap-4 md:grid-cols-3">
						<Card className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5">
							<CardContent className="pt-6">
								<div className="font-bold text-2xl">{filteredProjects.length}</div>
								<p className="text-muted-foreground text-sm">
									Total Projects
								</p>
							</CardContent>
						</Card>
						<Card className="bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5">
							<CardContent className="pt-6">
								<div className="font-bold text-2xl">{activeCount}</div>
								<p className="text-muted-foreground text-sm">Active</p>
							</CardContent>
						</Card>
						<Card className="bg-gradient-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5">
							<CardContent className="pt-6">
								<div className="font-bold text-2xl">{completedCount}</div>
								<p className="text-muted-foreground text-sm">Completed</p>
							</CardContent>
						</Card>
					</div>

					<div className="space-y-4">
						{filteredProjects.map((job) => {
							const displayTitle = job.project_name || job.title;
							const showJobTitle =
								!!job.project_name && job.project_name !== job.title;
							const addressLine =
								job.project_address || job.location;

							return (
								<Link
									key={job.id}
									href={`/subcontractor/projects/${job.id}`}
									className="block"
								>
									<Card className="cursor-pointer transition-shadow hover:shadow-md">
										<CardContent className="p-4">
											<div className="flex items-center justify-between gap-4">
												<div className="min-w-0 flex-1">
													<div className="mb-1 flex items-center gap-3">
														<FolderOpen className="h-5 w-5 shrink-0 text-primary" />
														<h3 className="truncate font-semibold">
															{displayTitle}
														</h3>
														<Badge
															variant="default"
															className={
																job.status === "in_progress"
																	? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
																	: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
															}
														>
															{job.status === "in_progress"
																? "Active"
																: "Completed"}
														</Badge>
													</div>
													{showJobTitle && (
														<p className="mb-1 ml-8 font-medium text-foreground/80 text-sm">
															{job.title}
														</p>
													)}
													<div className="ml-8 flex flex-wrap items-center gap-4 text-muted-foreground text-sm">
														<span className="flex items-center gap-1">
															<Briefcase className="h-3.5 w-3.5" />
															{TRADE_TYPE_LABELS[job.trade_type] ??
																job.trade_type}
														</span>
														<span className="flex items-center gap-1">
															<MapPin className="h-3.5 w-3.5" />
															{addressLine}
														</span>
														{(job.builder_company || job.builder_name) && (
															<span className="flex items-center gap-1">
																<Building className="h-3.5 w-3.5" />
																{job.builder_company ?? job.builder_name}
															</span>
														)}
														<span className="flex items-center gap-1">
															<DollarSign className="h-3.5 w-3.5" />
															${job.bid_amount.toLocaleString()}
														</span>
													</div>
												</div>
												<ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
											</div>
										</CardContent>
									</Card>
								</Link>
							);
						})}
					</div>
				</>
			)}
		</div>
	);
}

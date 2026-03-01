"use client";
import { format } from "date-fns";
import {
	AlertTriangle,
	ArrowLeft,
	Briefcase,
	Building2,
	ChevronRight,
	DollarSign,
	FileText,
	FolderOpen,
	MapPin,
	Plus,
	Receipt,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import DefectListTab from "@/components/defects/DefectListTab";
import ProjectInvoicesSection from "@/components/invoices/ProjectInvoicesSection";
import FeatureGate from "@/components/portal/FeatureGate";
import ProjectDocumentSection from "@/components/projects/ProjectDocumentSection";
import ProjectBudgetTab from "@/components/projects/ProjectBudgetTab";
import ProjectReportTab from "@/components/reports/ProjectReportTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import type { BuilderProject, ProjectDocument } from "@/lib/projectTypes";
import { type Job, type JobStatus, TRADE_TYPE_LABELS } from "@/lib/types";

export default function ProjectDetail() {
	const { id } = useParams<{ id: string }>();
	const { profile } = useAuth();
	const router = useRouter();
	const [project, setProject] = useState<BuilderProject | null>(null);
	const [jobs, setJobs] = useState<Job[]>([]);
	const [invoiceCount, setInvoiceCount] = useState(0);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (profile && id) {
			fetchProjectData();
		}
	}, [profile, id]);

	const fetchProjectData = async () => {
		if (!profile || !id) return;

		try {
			// Fetch project
			const { data: projectData, error: projectError } = await supabase
				.from("builder_projects")
				.select("*")
				.eq("id", id)
				.eq("builder_id", profile.id)
				.single();

			if (projectError) throw projectError;

			setProject({
				...projectData,
				status: projectData.status as "active" | "completed" | "archived",
				plans: (Array.isArray(projectData.plans)
					? projectData.plans
					: []) as unknown as ProjectDocument[],
				schedules: (Array.isArray(projectData.schedules)
					? projectData.schedules
					: []) as unknown as ProjectDocument[],
				photos: (Array.isArray(projectData.photos)
					? projectData.photos
					: []) as unknown as ProjectDocument[],
			} as BuilderProject);

			// Fetch jobs for this project
			const { data: jobsData, error: jobsError } = await supabase
				.from("jobs")
				.select("*")
				.eq("project_id", id)
				.order("created_at", { ascending: false });

			if (jobsError) throw jobsError;
			setJobs((jobsData ?? []) as unknown as Job[]);

			// Fetch invoice count for this project (table may not be in generated types yet)
			const { count } = await (supabase as any)
				.from("project_invoices")
				.select("*", { count: "exact", head: true })
				.eq("project_id", id);
			setInvoiceCount(count ?? 0);
		} catch (error) {
			logger.error("Error fetching project:", error);
		} finally {
			setLoading(false);
		}
	};

	const getStatusBadgeClasses = (status: JobStatus) => {
		switch (status) {
			case "open":
				return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
			case "in_progress":
				return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
			case "completed":
				return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400";
			case "cancelled":
				return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
			default:
				return "bg-gray-100 text-gray-800";
		}
	};

	const updateProjectDocuments = async (
		type: "plans" | "schedules" | "photos",
		documents: ProjectDocument[],
	) => {
		if (!project) return;

		try {
			const { error } = await supabase
				.from("builder_projects")
				.update({ [type]: documents as any })
				.eq("id", project.id);

			if (error) throw error;

			setProject((prev) => (prev ? { ...prev, [type]: documents } : null));
		} catch (error) {
			logger.error("Error updating documents:", error);
			toast.error("Failed to update documents");
		}
	};

	if (loading) {
		return (
			<div className="space-y-6">
				<div className="h-8 w-48 animate-pulse rounded bg-muted" />
				<div className="h-64 animate-pulse rounded-lg bg-muted" />
			</div>
		);
	}

	if (!project) {
		return (
			<div className="py-12 text-center">
				<Building2 className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
				<h2 className="mb-2 font-semibold text-xl">Project not found</h2>
				<p className="mb-4 text-muted-foreground">
					This project doesn't exist or you don't have access to it.
				</p>
				<Button
					onClick={() =>
						router.push(
							"/builder/projects" as Parameters<typeof router.push>[0],
						)
					}
				>
					Back to Projects
				</Button>
			</div>
		);
	}

	const activeJobs = jobs.filter(
		(j) => j.status === "open" || j.status === "in_progress",
	);
	const completedJobs = jobs.filter((j) => j.status === "completed");

	return (
		<div className="space-y-6 ">
				{/* Header */}
				<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
					<div className="flex items-start gap-4">
						<Button
							variant="ghost"
							size="icon"
							onClick={() =>
								router.push(
									"/builder/projects" as Parameters<typeof router.push>[0],
								)
							}
						>
							<ArrowLeft className="h-5 w-5" />
						</Button>
						<div>
							<div className="flex items-center gap-3">
								<FolderOpen className="h-6 w-6 text-primary" />
								<h1 className="font-bold text-2xl text-foreground">
									{project.name}
								</h1>
								<Badge
									variant="default"
									className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
								>
									{project.status}
								</Badge>
							</div>
							<div className="mt-2 flex items-center gap-2 text-muted-foreground">
								<MapPin className="h-4 w-4" />
								<span>
									{project.address}, {project.suburb}, {project.state}
								</span>
							</div>
						</div>
					</div>
					<Link href={`/builder/post-job?project=${project.id}`}>
						<Button>
							<Plus className="mr-2 h-4 w-4" />
							Post Job to Project
						</Button>
					</Link>
				</div>

				{/* Stats */}
				<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
					<Card className="bg-linear-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5">
						<CardContent className="pt-6">
							<div className="font-bold text-2xl">{jobs.length}</div>
							<p className="text-muted-foreground text-sm">Total Jobs</p>
						</CardContent>
					</Card>
					<Card className="bg-linear-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5">
						<CardContent className="pt-6">
							<div className="font-bold text-2xl">{activeJobs.length}</div>
							<p className="text-muted-foreground text-sm">Active Jobs</p>
						</CardContent>
					</Card>
					<Card className="bg-linear-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5">
						<CardContent className="pt-6">
							<div className="font-bold text-2xl">{completedJobs.length}</div>
							<p className="text-muted-foreground text-sm">Completed</p>
						</CardContent>
					</Card>
					<Card className="bg-linear-to-br from-slate-100/80 to-slate-50/40 dark:from-slate-500/10 dark:to-slate-500/5">
						<CardContent className="pt-6">
							<div className="font-bold text-2xl">
								{project.plans.length +
									project.schedules.length +
									project.photos.length}
							</div>
							<p className="text-muted-foreground text-sm">Documents</p>
						</CardContent>
					</Card>
					<Card className="bg-linear-to-br from-violet-100/80 to-violet-50/40 dark:from-violet-500/10 dark:to-violet-500/5">
						<CardContent className="pt-6">
							<div className="font-bold text-2xl">{invoiceCount}</div>
							<p className="text-muted-foreground text-sm">Invoices</p>
						</CardContent>
					</Card>
				</div>

				{/* Site Access Details */}
				{project.site_access_details && (
					<Card>
						<CardHeader>
							<CardTitle className="text-lg">Site Access Details</CardTitle>
						</CardHeader>
						<CardContent>
							<p className="whitespace-pre-wrap text-muted-foreground">
								{project.site_access_details}
							</p>
						</CardContent>
					</Card>
				)}

				{/* Tabs for Jobs, Documents, Invoices, Defects, Reports, Budget */}
				<Tabs defaultValue="jobs">
					<TabsList className="flex-wrap">
						<TabsTrigger value="jobs">Jobs ({jobs.length})</TabsTrigger>
						<TabsTrigger value="documents">Documents</TabsTrigger>
						<TabsTrigger value="invoices">
							<Receipt className="mr-2 h-4 w-4" />
							Invoices ({invoiceCount})
						</TabsTrigger>
						<TabsTrigger value="defects">
							<AlertTriangle className="mr-2 h-4 w-4" />
							Defects
						</TabsTrigger>
						<TabsTrigger value="reports">
							<FileText className="mr-2 h-4 w-4" />
							Reports
						</TabsTrigger>
						<TabsTrigger value="budget">
							<DollarSign className="mr-2 h-4 w-4" />
							Budget
						</TabsTrigger>
					</TabsList>

					<TabsContent value="jobs" className="mt-6">
						{jobs.length === 0 ? (
							<Card>
								<CardContent className="py-12 text-center">
									<Briefcase className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
									<p className="mb-4 text-muted-foreground">
										No jobs posted for this project yet
									</p>
									<Link href={`/builder/post-job?project=${project.id}`}>
										<Button>Post Your First Job</Button>
									</Link>
								</CardContent>
							</Card>
						) : (
							<div className="flex flex-col gap-4">
								{jobs.map((job) => (
									<Link key={job.id} href={`/builder/jobs/${job.id}`}>
										<Card className="cursor-pointer transition-shadow hover:shadow-md">
											<CardContent className="p-4">
												<div className="flex items-center justify-between gap-4">
													<div className="min-w-0">
														<div className="mb-1 flex items-center gap-3">
															<h3 className="truncate font-semibold">
																{job.title}
															</h3>
															<span
																className={`rounded-full px-2 py-0.5 font-medium text-xs ${getStatusBadgeClasses(job.status)}`}
															>
																{job.status.replace("_", " ")}
															</span>
														</div>
														<div className="flex items-center gap-4 text-muted-foreground text-sm">
															<span>{TRADE_TYPE_LABELS[job.trade_type]}</span>
															{job.start_date && (
																<span>
																	{format(
																		new Date(job.start_date),
																		"MMM d, yyyy",
																	)}
																</span>
															)}
														</div>
													</div>
													<ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
												</div>
											</CardContent>
										</Card>
									</Link>
								))}
							</div>
						)}
					</TabsContent>

					<TabsContent value="invoices" className="mt-6">
						<ProjectInvoicesSection
							projectId={project.id}
							projectName={project.name}
						/>
					</TabsContent>

					<TabsContent value="documents" className="mt-6">
						<div className="grid gap-6 md:grid-cols-3">
							<ProjectDocumentSection
								type="plans"
								documents={project.plans}
								onDocumentsChange={(docs) =>
									updateProjectDocuments("plans", docs)
								}
								projectId={project.id}
							/>
							<ProjectDocumentSection
								type="schedules"
								documents={project.schedules}
								onDocumentsChange={(docs) =>
									updateProjectDocuments("schedules", docs)
								}
								projectId={project.id}
							/>
							<ProjectDocumentSection
								type="photos"
								documents={project.photos}
								onDocumentsChange={(docs) =>
									updateProjectDocuments("photos", docs)
								}
								projectId={project.id}
							/>
						</div>
					</TabsContent>

					<TabsContent value="defects" className="mt-6">
						<FeatureGate feature="defects">
							<DefectListTab
								projectId={project.id}
								plans={project.plans}
								jobs={jobs.map((j) => ({ id: j.id, title: j.title }))}
							/>
						</FeatureGate>
					</TabsContent>

					<TabsContent value="reports" className="mt-6">
						<FeatureGate feature="project_reports">
							<ProjectReportTab
								projectId={project.id}
								projectName={project.name}
							/>
						</FeatureGate>
					</TabsContent>

					<TabsContent value="budget" className="mt-6">
						<ProjectBudgetTab
							projectId={project.id}
							jobs={jobs}
							projectBudget={project.budget ?? null}
						/>
					</TabsContent>
				</Tabs>
			</div>
	);
}

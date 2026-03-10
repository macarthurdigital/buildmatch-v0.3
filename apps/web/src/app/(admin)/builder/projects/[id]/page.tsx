"use client";
import { format } from "date-fns";
import { useEffect, useState } from "react";
import {
	AlertTriangle,
	ArrowLeft,
	Briefcase,
	Building2,
	Calendar,
	ChevronRight,
	Clock,
	DollarSign,
	FileText,
	FolderOpen,
	Image,
	MapPin,
	Pencil,
	Plus,
	Receipt,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import DefectListTab from "@/components/defects/DefectListTab";
import ProjectInvoicesSection from "@/components/invoices/ProjectInvoicesSection";
import FeatureGate from "@/components/portal/FeatureGate";
import ProjectDocumentSection from "@/components/projects/ProjectDocumentSection";
import ProjectBudgetTab from "@/components/projects/ProjectBudgetTab";
import BuilderSiteDiaryTab from "@/components/projects/BuilderSiteDiaryTab";
import BuilderTimesheetsTab from "@/components/projects/BuilderTimesheetsTab";
import ProjectReportTab from "@/components/reports/ProjectReportTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useAuthHeaders } from "@/hooks/useAuthHeaders";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { budgetKeys, projectKeys } from "@/lib/query-keys";
import type { BuilderProject, ProjectDocument } from "@/lib/projectTypes";
import { type Job, type JobStatus, TRADE_TYPE_LABELS } from "@/lib/types";

async function fetchProject(
	id: string,
	builderId: string,
): Promise<BuilderProject> {
	const { data, error } = await supabase
		.from("builder_projects")
		.select("*")
		.eq("id", id)
		.eq("builder_id", builderId)
		.single();
	if (error) throw error;
	return {
		...data,
		status: data.status as "active" | "completed" | "archived",
		plans: (Array.isArray(data.plans) ? data.plans : []) as unknown as ProjectDocument[],
		schedules: (Array.isArray(data.schedules) ? data.schedules : []) as unknown as ProjectDocument[],
		photos: (Array.isArray(data.photos) ? data.photos : []) as unknown as ProjectDocument[],
		receipts: (Array.isArray(data.receipts) ? data.receipts : []) as unknown as ProjectDocument[],
	} as BuilderProject;
}

async function fetchJobsForProject(projectId: string): Promise<Job[]> {
	const { data, error } = await supabase
		.from("jobs")
		.select("*")
		.eq("project_id", projectId)
		.order("created_at", { ascending: false });
	if (error) throw error;
	return (data ?? []) as unknown as Job[];
}

async function fetchInvoiceCount(projectId: string): Promise<number> {
	const { count } = await (supabase as any)
		.from("project_invoices")
		.select("*", { count: "exact", head: true })
		.eq("project_id", projectId);
	return count ?? 0;
}

export default function ProjectDetail() {
	const { id } = useParams<{ id: string }>();
	const { profile } = useAuth();
	const { getHeaders } = useAuthHeaders();
	const router = useRouter();
	const queryClient = useQueryClient();

	const projectQuery = useQuery({
		queryKey: projectKeys.detail(id ?? ""),
		queryFn: () => fetchProject(id!, profile!.id),
		enabled: !!id && !!profile?.id,
		staleTime: 60 * 1000,
	});

	const jobsQuery = useQuery({
		queryKey: projectKeys.jobs(id ?? ""),
		queryFn: () => fetchJobsForProject(id!),
		enabled: !!id && !!profile?.id,
		staleTime: 60 * 1000,
	});

	const invoiceCountQuery = useQuery({
		queryKey: projectKeys.invoiceCount(id ?? ""),
		queryFn: () => fetchInvoiceCount(id!),
		enabled: !!id && !!profile?.id,
		staleTime: 60 * 1000,
	});

	const budgetSummaryQuery = useQuery({
		queryKey: budgetKeys.summary(id ?? ""),
		queryFn: async () => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`/api/projects/${id}/budget/summary`, { headers });
			if (!res.ok) throw new Error("Failed to load budget summary");
			const data = await res.json();
			return data.totalBudget as number;
		},
		enabled: !!id && !!projectQuery.data?.id,
		staleTime: 60 * 1000,
	});

	const project = projectQuery.data ?? null;
	const jobs = jobsQuery.data ?? [];
	const invoiceCount = invoiceCountQuery.data ?? 0;
	const totalBudgetDisplay = budgetSummaryQuery.data ?? 0;
	const [mainTab, setMainTab] = useState<string>("jobs");
	const [contractsSubTab, setContractsSubTab] = useState<"invoicing" | "timesheets">("invoicing");
	const [documentType, setDocumentType] = useState<"plans" | "schedules" | "photos" | "receipts">("plans");
	const [editingBudget, setEditingBudget] = useState(false);
	const [budgetEditValue, setBudgetEditValue] = useState("");
	const [savingBudget, setSavingBudget] = useState(false);
	const loading =
		projectQuery.isLoading || jobsQuery.isLoading || invoiceCountQuery.isLoading;
	const error = projectQuery.error || jobsQuery.error || invoiceCountQuery.error;

	// Prefetch budget data when project is loaded so Budget tab opens fast
	useEffect(() => {
		if (!id || !project?.id || !getHeaders) return;
		const base = `/api/projects/${id}/budget`;
		const stale = 60 * 1000;
		queryClient.prefetchQuery({
			queryKey: budgetKeys.categories(id),
			queryFn: async () => {
				const headers = (await getHeaders()) as Record<string, string>;
				const res = await fetch(`${base}/categories`, { headers });
				if (!res.ok) throw new Error("Failed to load categories");
				const data = await res.json();
				return data.categories ?? [];
			},
			staleTime: stale,
		});
		queryClient.prefetchQuery({
			queryKey: budgetKeys.items(id),
			queryFn: async () => {
				const headers = (await getHeaders()) as Record<string, string>;
				const res = await fetch(`${base}/items`, { headers });
				if (!res.ok) throw new Error("Failed to load items");
				const data = await res.json();
				return data.items ?? [];
			},
			staleTime: stale,
		});
		queryClient.prefetchQuery({
			queryKey: budgetKeys.modifications(id),
			queryFn: async () => {
				const headers = (await getHeaders()) as Record<string, string>;
				const res = await fetch(`${base}/modifications`, { headers });
				if (!res.ok) throw new Error("Failed to load modifications");
				const data = await res.json();
				return data.modifications ?? [];
			},
			staleTime: stale,
		});
		queryClient.prefetchQuery({
			queryKey: budgetKeys.actuals(id),
			queryFn: async () => {
				const headers = (await getHeaders()) as Record<string, string>;
				const res = await fetch(`${base}/actuals`, { headers });
				if (!res.ok) throw new Error("Failed to load actuals");
				const data = await res.json();
				return data;
			},
			staleTime: stale,
		});
		queryClient.prefetchQuery({
			queryKey: budgetKeys.costRecords(id),
			queryFn: async () => {
				const headers = (await getHeaders()) as Record<string, string>;
				const res = await fetch(`${base}/cost-records`, { headers });
				if (!res.ok) throw new Error("Failed to load cost records");
				const data = await res.json();
				return data.costRecords ?? [];
			},
			staleTime: stale,
		});
		queryClient.prefetchQuery({
			queryKey: budgetKeys.summary(id),
			queryFn: async () => {
				const headers = (await getHeaders()) as Record<string, string>;
				const res = await fetch(`${base}/summary`, { headers });
				if (!res.ok) throw new Error("Failed to load budget summary");
				const data = await res.json();
				return data.totalBudget as number;
			},
			staleTime: stale,
		});
	}, [id, project?.id, queryClient, getHeaders]);

	if (error) {
		logger.error("Error fetching project:", error);
	}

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
		type: "plans" | "schedules" | "photos" | "receipts",
		documents: ProjectDocument[],
	) => {
		if (!project || !id) return;

		try {
			const { error } = await supabase
				.from("builder_projects")
				.update({ [type]: documents as any })
				.eq("id", project.id);

			if (error) throw error;

			queryClient.invalidateQueries({ queryKey: projectKeys.detail(id) });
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
		<div className="space-y-6 min-w-0 max-w-full overflow-x-hidden">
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
					<Card
						className="cursor-pointer bg-linear-to-br from-slate-100/80 to-slate-50/40 transition-shadow hover:shadow-md dark:from-slate-500/10 dark:to-slate-500/5"
						onClick={() => !editingBudget && setMainTab("budget")}
						role="button"
						tabIndex={0}
						onKeyDown={(e) => {
							if (!editingBudget && (e.key === "Enter" || e.key === " ")) {
								e.preventDefault();
								setMainTab("budget");
							}
						}}
					>
						<CardContent className="pt-6">
							<div className="flex items-center justify-between gap-2">
								{editingBudget ? (
									<div className="flex flex-1 flex-col gap-2" onClick={(e) => e.stopPropagation()}>
										<Input
											type="number"
											min={0}
											step={1}
											placeholder="Budget"
											value={budgetEditValue}
											onChange={(e) => setBudgetEditValue(e.target.value)}
											className="h-9 font-bold text-lg"
											autoFocus
										/>
										<div className="flex gap-2">
											<Button
												size="sm"
												disabled={savingBudget}
												onClick={async () => {
													const num = parseFloat(String(budgetEditValue).replace(/,/g, ""));
													if (!Number.isFinite(num) || num < 0) {
														toast.error("Enter a valid budget amount");
														return;
													}
													setSavingBudget(true);
													try {
														const headers = (await getHeaders()) as Record<string, string>;
														const res = await fetch(`/api/projects/${project.id}`, {
															method: "PATCH",
															headers,
															body: JSON.stringify({ budget: num }),
														});
														if (!res.ok) {
															const err = await res.json().catch(() => ({}));
															throw new Error(err.error ?? "Failed to update budget");
														}
														queryClient.invalidateQueries({ queryKey: projectKeys.detail(project.id) });
														queryClient.invalidateQueries({ queryKey: budgetKeys.summary(project.id) });
														setEditingBudget(false);
														setBudgetEditValue("");
														toast.success("Budget updated");
													} catch (e) {
														toast.error(e instanceof Error ? e.message : "Failed to update budget");
													} finally {
														setSavingBudget(false);
													}
												}}
											>
												Save
											</Button>
											<Button
												size="sm"
												variant="ghost"
												disabled={savingBudget}
												onClick={() => {
													setEditingBudget(false);
													setBudgetEditValue("");
												}}
											>
												Cancel
											</Button>
										</div>
									</div>
								) : (
									<>
										<div className="font-bold text-2xl">
											{totalBudgetDisplay > 0
												? `$${Number(totalBudgetDisplay).toLocaleString()}`
												: "Set budget"}
										</div>
										<Button
											variant="ghost"
											size="icon"
											className="h-8 w-8 shrink-0"
											aria-label="Edit budget"
											onClick={(e) => {
												e.stopPropagation();
												setBudgetEditValue(project.budget != null ? String(project.budget) : String(totalBudgetDisplay || ""));
												setEditingBudget(true);
											}}
										>
											<Pencil className="h-4 w-4" />
										</Button>
									</>
								)}
							</div>
							<p className="text-muted-foreground text-sm">Budget</p>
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
				<Tabs value={mainTab} onValueChange={setMainTab}>
					{/* Mobile: dropdown for main tab */}
					<div className="mb-4 w-full sm:hidden">
						<Select value={mainTab} onValueChange={setMainTab}>
							<SelectTrigger className="w-full">
								<SelectValue placeholder="Section" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="jobs">Jobs ({jobs.length})</SelectItem>
								<SelectItem value="site-diary">Site Diary</SelectItem>
								<SelectItem value="documents">Documents & Photos</SelectItem>
								<SelectItem value="invoices">
									Contracts & Invoicing ({invoiceCount})
								</SelectItem>
								<SelectItem value="defects">Defects</SelectItem>
								<SelectItem value="reports">Reports</SelectItem>
								<SelectItem value="budget">$ Budget</SelectItem>
							</SelectContent>
						</Select>
					</div>
					{/* Desktop: tab list */}
					<TabsList className="hidden sm:flex flex-wrap">
						<TabsTrigger value="jobs">Jobs ({jobs.length})</TabsTrigger>
						<TabsTrigger value="site-diary">
							<Calendar className="mr-2 h-4 w-4" />
							Site Diary
						</TabsTrigger>
						<TabsTrigger value="documents">Documents & Photos</TabsTrigger>
						<TabsTrigger value="invoices">
							<Receipt className="mr-2 h-4 w-4" />
							Contracts & Invoicing ({invoiceCount})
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
							$ Budget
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

					<TabsContent value="site-diary" className="mt-6">
						<FeatureGate feature="site_diary">
							<BuilderSiteDiaryTab
								projectId={project.id}
								projectName={project.name}
							/>
						</FeatureGate>
					</TabsContent>

					<TabsContent value="invoices" className="mt-6">
						<Tabs
							value={contractsSubTab}
							onValueChange={(v) =>
								setContractsSubTab(v === "timesheets" ? "timesheets" : "invoicing")
							}
							className="w-full"
						>
							{/* Mobile: dropdown for Invoicing vs Timesheets */}
							<div className="mb-4 w-full sm:hidden">
								<Select
									value={contractsSubTab}
									onValueChange={(v) =>
										setContractsSubTab(
											v === "timesheets" ? "timesheets" : "invoicing",
										)
									}
								>
									<SelectTrigger className="w-full">
										<SelectValue placeholder="Contracts & Invoicing" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="invoicing">Invoicing</SelectItem>
										<SelectItem value="timesheets">Timesheets</SelectItem>
									</SelectContent>
								</Select>
							</div>
							{/* Desktop: tab list */}
							<TabsList className="mb-4 hidden sm:inline-flex">
								<TabsTrigger value="invoicing">
									<Receipt className="mr-2 h-4 w-4" />
									Invoicing
								</TabsTrigger>
								<TabsTrigger value="timesheets">
									<Clock className="mr-2 h-4 w-4" />
									Timesheets
								</TabsTrigger>
							</TabsList>
							<TabsContent value="invoicing" className="mt-4 sm:mt-4">
								<ProjectInvoicesSection
									projectId={project.id}
									projectName={project.name}
								/>
							</TabsContent>
							<TabsContent value="timesheets" className="mt-4 sm:mt-4">
								<BuilderTimesheetsTab
									projectId={project.id}
									jobs={jobs}
								/>
							</TabsContent>
						</Tabs>
					</TabsContent>

					<TabsContent value="documents" className="mt-6">
						<Tabs
							value={documentType}
							onValueChange={(v) =>
								setDocumentType(
									v === "schedules" ? "schedules" : v === "photos" ? "photos" : v === "receipts" ? "receipts" : "plans",
								)
							}
							className="w-full"
						>
							<div className="mb-4 w-full sm:hidden">
								<Select
									value={documentType}
									onValueChange={(v) =>
										setDocumentType(
											v === "schedules"
												? "schedules"
												: v === "photos"
													? "photos"
													: v === "receipts"
														? "receipts"
														: "plans",
										)
									}
								>
									<SelectTrigger className="w-full">
										<SelectValue placeholder="Document type" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="plans">Plans</SelectItem>
										<SelectItem value="schedules">Schedules</SelectItem>
										<SelectItem value="photos">Photos</SelectItem>
										<SelectItem value="receipts">Receipts</SelectItem>
									</SelectContent>
								</Select>
							</div>
							<TabsList className="mb-4 hidden sm:inline-flex">
								<TabsTrigger value="plans">
									<FileText className="mr-2 h-4 w-4" />
									Plans
								</TabsTrigger>
								<TabsTrigger value="schedules">
									<Calendar className="mr-2 h-4 w-4" />
									Schedules
								</TabsTrigger>
								<TabsTrigger value="photos">
									<Image className="mr-2 h-4 w-4" />
									Photos
								</TabsTrigger>
								<TabsTrigger value="receipts">
									<Receipt className="mr-2 h-4 w-4" />
									Receipts
								</TabsTrigger>
							</TabsList>
							<div className="mt-4 sm:mt-4">
								<ProjectDocumentSection
									type={documentType}
									documents={
										documentType === "plans"
											? project.plans
											: documentType === "schedules"
												? project.schedules
												: documentType === "photos"
													? project.photos
													: project.receipts
									}
									onDocumentsChange={(docs) =>
										updateProjectDocuments(documentType, docs)
									}
									projectId={project.id}
									variant="fullWidth"
								/>
							</div>
						</Tabs>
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

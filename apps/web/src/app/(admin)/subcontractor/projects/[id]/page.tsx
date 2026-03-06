"use client";

import { format } from "date-fns";
import {
	ArrowLeft,
	BookOpen,
	Briefcase,
	Building,
	FileCheck,
	FileText,
	FolderOpen,
	MapPin,
	Receipt,
	Clock,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BuilderProfileLink } from "@/components/profile/BuilderProfileLink";
import { ContractPreviewDialog } from "@/components/contracts/ContractPreviewDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";
import { useSubcontractorProjectDetail } from "@/hooks/useSubcontractorProjectDetail";
import { useSubcontractorJobDetail } from "@/app/(admin)/subcontractor/jobs/[id]/useSubcontractorJobDetail";
import { SubcontractorDocumentsTabContent } from "@/app/(admin)/subcontractor/jobs/[id]/SubcontractorDocumentsTabContent";
import { SubcontractorTimeLogsSection } from "@/app/(admin)/subcontractor/jobs/[id]/SubcontractorTimeLogsSection";
import SubcontractorInvoicesTab from "@/components/invoices/SubcontractorInvoicesTab";
import JobInvoicesTab from "@/components/jobs/JobInvoicesTab";
import { Skeleton } from "@/components/ui/skeleton";

export default function SubcontractorProjectDetailPage() {
	const params = useParams<{ id: string }>();
	const id = typeof params.id === "string" ? params.id : params.id?.[0] ?? "";
	const { profile } = useAuth();
	const { project, loading: projectLoading } = useSubcontractorProjectDetail(
		id,
		profile?.id,
	);
	const detail = useSubcontractorJobDetail(id);
	const {
		job,
		loading: jobLoading,
		fetchJobDetails,
		existingBid,
		timeLogs,
		completionRequest,
		requestingCompletion,
		showCompletionConfirm,
		setShowCompletionConfirm,
		handleRequestHourlyJobCompletion,
		handleSubmitTimeLog,
		submittingTimeLog,
		handlePreviewContract,
		contractPreviewPdfUrl,
		contractPreviewOpen,
		closeContractPreview,
	} = detail;

	const loading = projectLoading;
	const notFound = !loading && !project;

	if (loading) {
		return (
			<div className="space-y-6">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-64 w-full rounded-lg" />
			</div>
		);
	}

	if (notFound) {
		return (
			<div className="py-12 text-center">
				<FolderOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
				<h2 className="mb-2 font-semibold text-xl">Project not found</h2>
				<p className="mb-4 text-muted-foreground">
					This project doesn&apos;t exist or you don&apos;t have access to it.
				</p>
				<Button asChild>
					<Link href="/subcontractor/projects">Back to Projects</Link>
				</Button>
			</div>
		);
	}

	if (!project) return null;

	const displayTitle = project.projectName || project.jobTitle;
	const contractLabel =
		project.pricingType === "hourly"
			? "Original Estimate"
			: "Contract Value";

	return (
		<>
			<div className="space-y-6">
				{/* Header */}
				<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
					<div className="flex items-start gap-4">
						<Button variant="ghost" size="icon" asChild>
							<Link href="/subcontractor/projects">
								<ArrowLeft className="h-5 w-5" />
							</Link>
						</Button>
						<div>
							<div className="flex items-center gap-3">
								<FolderOpen className="h-6 w-6 text-primary" />
								<h1 className="font-bold text-2xl text-foreground">
									{displayTitle}
								</h1>
								<Badge
									variant="default"
									className={
										project.status === "in_progress"
											? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
											: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
									}
								>
									{project.status === "in_progress" ? "Active" : "Completed"}
								</Badge>
							</div>
							<div className="mt-2 flex flex-wrap items-center gap-4 text-muted-foreground text-sm">
								<span className="flex items-center gap-1">
									<MapPin className="h-4 w-4" />
									{project.location}
								</span>
								{project.builderCompany && (
									<span className="flex items-center gap-1">
										<Building className="h-4 w-4" />
										{project.builderCompany}
									</span>
								)}
							</div>
						</div>
					</div>
					<Button variant="outline" asChild>
						<Link href={`/subcontractor/jobs/${project.jobId}`}>
							<Briefcase className="mr-2 h-4 w-4" />
							View Job Details
						</Link>
					</Button>
				</div>

				{/* Stats */}
				<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
					<Card className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5">
						<CardContent className="pt-6">
							<div className="font-medium text-muted-foreground text-sm">
								Trade
							</div>
							<p className="font-bold text-lg">
								{TRADE_TYPE_LABELS[project.tradeType] ?? project.tradeType}
							</p>
						</CardContent>
					</Card>
					<Card className="bg-gradient-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5">
						<CardContent className="pt-6">
							<div className="font-medium text-muted-foreground text-sm">
								{contractLabel}
							</div>
							<p className="font-bold text-lg">
								${project.bidAmount.toLocaleString()}
							</p>
						</CardContent>
					</Card>
					<Card className="bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5">
						<CardContent className="pt-6">
							<div className="font-medium text-muted-foreground text-sm">
								Builder
							</div>
							<p className="truncate font-bold text-lg">
								{project.builderId ? (
									<BuilderProfileLink
										profileId={project.builderId}
										displayName={
											project.builderCompany || project.builderName || "Builder"
										}
										companyName={
											project.builderCompany && project.builderName
												? project.builderName
												: null
										}
									/>
								) : (
									project.builderCompany || project.builderName || "—"
								)}
							</p>
						</CardContent>
					</Card>
					<Card className="bg-gradient-to-br from-violet-100/80 to-violet-50/40 dark:from-violet-500/10 dark:to-violet-500/5">
						<CardContent className="pt-6">
							<div className="font-medium text-muted-foreground text-sm">
								Start Date
							</div>
							<p className="font-bold text-lg">
								{project.startDate
									? format(new Date(project.startDate), "MMM d, yyyy")
									: "—"}
							</p>
						</CardContent>
					</Card>
				</div>

				{/* Tabs */}
				<Tabs defaultValue="diary" className="space-y-4">
					<TabsList className="flex-wrap">
						<TabsTrigger value="diary">
							<BookOpen className="mr-1.5 h-4 w-4" />
							Site Diary
						</TabsTrigger>
						<TabsTrigger value="documents">
							<FileText className="mr-1.5 h-4 w-4" />
							Documents & Photos
						</TabsTrigger>
						<TabsTrigger value="contracts-invoicing">
							<Receipt className="mr-1.5 h-4 w-4" />
							Contracts & Invoicing
						</TabsTrigger>
					</TabsList>

					<TabsContent value="diary" className="mt-6">
						<Card>
							<CardContent className="py-12 text-center">
								<BookOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
								<p className="mb-4 text-muted-foreground">
									Site diary is managed by the builder. View job details for
									documents and activity.
								</p>
								<Button asChild variant="outline">
									<Link href={`/subcontractor/jobs/${project.jobId}`}>
										View Job Details
									</Link>
								</Button>
							</CardContent>
						</Card>
					</TabsContent>

					<TabsContent value="documents" className="mt-6">
						{jobLoading || !job ? (
							<Skeleton className="h-48 w-full" />
						) : (
							<SubcontractorDocumentsTabContent
								bidAccepted={true}
								job={job}
								onRefresh={fetchJobDetails}
							/>
						)}
					</TabsContent>

					<TabsContent value="contracts-invoicing" className="mt-6">
						<Tabs defaultValue="contracts" className="space-y-4">
							<TabsList>
								<TabsTrigger value="contracts">
									<FileCheck className="mr-1.5 h-4 w-4" />
									Contracts
								</TabsTrigger>
								<TabsTrigger value="invoices">
									<Receipt className="mr-1.5 h-4 w-4" />
									Invoicing
								</TabsTrigger>
								<TabsTrigger value="payment-invoices">
									<Receipt className="mr-1.5 h-4 w-4" />
									Payment invoices
								</TabsTrigger>
								<TabsTrigger value="timesheets">
									<Clock className="mr-1.5 h-4 w-4" />
									Timesheets
								</TabsTrigger>
							</TabsList>

							<TabsContent value="contracts" className="mt-4">
								{jobLoading || !job ? (
									<Skeleton className="h-32 w-full" />
								) : existingBid ? (
									<Card>
										<CardContent className="pt-6">
											<p className="mb-4 text-muted-foreground text-sm">
												Preview the draft contract for this job.
											</p>
											<Button
												variant="outline"
												onClick={handlePreviewContract}
											>
												Preview draft contract
											</Button>
										</CardContent>
									</Card>
								) : (
									<Card>
										<CardContent className="py-8 text-center text-muted-foreground text-sm">
											No contract yet. Submit and accept a bid on the job
											details page.
										</CardContent>
									</Card>
								)}
							</TabsContent>

							<TabsContent value="invoices" className="mt-4">
								{project.projectId ? (
									<SubcontractorInvoicesTab
										projectId={project.projectId}
									/>
								) : (
									<Card>
										<CardContent className="py-12 text-center">
											<Receipt className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
											<p className="text-muted-foreground">
												Invoicing is available for jobs linked to a builder
												project.
											</p>
										</CardContent>
									</Card>
								)}
							</TabsContent>

							<TabsContent value="payment-invoices" className="mt-4">
								{jobLoading || !job ? (
									<Skeleton className="h-32 w-full" />
								) : (
									<JobInvoicesTab jobId={project.jobId} onRefresh={fetchJobDetails} />
								)}
							</TabsContent>

							<TabsContent value="timesheets" className="mt-4">
								{jobLoading || !job ? (
									<Skeleton className="h-32 w-full" />
								) : existingBid?.pricing_type === "hourly" &&
								  existingBid.hourly_rate ? (
									<SubcontractorTimeLogsSection
										job={job}
										existingBid={existingBid}
										timeLogs={timeLogs}
										completionRequest={completionRequest}
										requestingCompletion={requestingCompletion}
										showCompletionConfirm={showCompletionConfirm}
										setShowCompletionConfirm={setShowCompletionConfirm}
										onRequestCompletion={handleRequestHourlyJobCompletion}
										onSubmitTimeLog={handleSubmitTimeLog}
										submittingTimeLog={submittingTimeLog}
									/>
								) : (
									<Card>
										<CardContent className="py-8 text-center text-muted-foreground text-sm">
											Timesheets apply to hourly jobs. View job details for
											other job types.
										</CardContent>
									</Card>
								)}
							</TabsContent>
						</Tabs>
					</TabsContent>
				</Tabs>
			</div>

			<ContractPreviewDialog
				open={contractPreviewOpen}
				onOpenChange={(open) => {
					if (!open) closeContractPreview();
				}}
				pdfUrl={contractPreviewPdfUrl}
				title="Draft contract preview"
			/>
		</>
	);
}

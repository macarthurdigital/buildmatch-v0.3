"use client";

import { useEffect, useState } from "react";
import DefectListTab from "@/components/defects/DefectListTab";
import ProjectInvoicesSection from "@/components/invoices/ProjectInvoicesSection";
import FeatureGate from "@/components/portal/FeatureGate";
import BuilderSiteDiaryTab from "@/components/projects/BuilderSiteDiaryTab";
import BuilderTimesheetsTab from "@/components/projects/BuilderTimesheetsTab";
import ProjectBudgetTab from "@/components/projects/ProjectBudgetTab";
import ProjectDocumentSection from "@/components/projects/ProjectDocumentSection";
import ProjectReportTab from "@/components/reports/ProjectReportTab";
import { TabsContent } from "@/components/ui/tabs";
import type { BuilderProjectWithCount } from "@/hooks/useBuilderProjects";
import type { ProjectDocument } from "@/lib/projectTypes";
import type { Job } from "@/lib/types";

export interface ProjectDetailTabContentProps {
	project: BuilderProjectWithCount;
	projectId: string;
	jobs: { id: string; title: string; trade_type?: string }[];
}

function safeDocs(arr: unknown): ProjectDocument[] {
	return Array.isArray(arr) ? (arr as ProjectDocument[]) : [];
}

export default function ProjectDetailTabContent({
	project,
	projectId,
	jobs,
}: ProjectDetailTabContentProps) {
	const [plans, setPlans] = useState<ProjectDocument[]>(() =>
		safeDocs(project.plans),
	);
	const [schedules, setSchedules] = useState<ProjectDocument[]>(() =>
		safeDocs(project.schedules),
	);
	const [photos, setPhotos] = useState<ProjectDocument[]>(() =>
		safeDocs(project.photos),
	);
	const [receipts, setReceipts] = useState<ProjectDocument[]>(() =>
		safeDocs(project.receipts),
	);

	useEffect(() => {
		setPlans(safeDocs(project.plans));
		setSchedules(safeDocs(project.schedules));
		setPhotos(safeDocs(project.photos));
		setReceipts(safeDocs(project.receipts));
	}, [project.plans, project.schedules, project.photos, project.receipts]);

	const jobsForDefects = jobs.map((j) => ({ id: j.id, title: j.title }));
	const jobsForBudget = jobs.map((j) => ({ id: j.id, title: j.title }));
	const jobsForTimesheets = jobs as Job[];

	return (
		<>
			<TabsContent value="overview" className="space-y-2">
				<p className="text-muted-foreground text-sm">
					Status: {project.status}
				</p>
				{project.site_access_details && (
					<p className="text-muted-foreground text-sm">
						Site access: {project.site_access_details}
					</p>
				)}
			</TabsContent>

			<TabsContent value="documents" className="space-y-4">
				<div className="space-y-4">
					<ProjectDocumentSection
						type="plans"
						documents={plans}
						onDocumentsChange={setPlans}
						projectId={projectId}
					/>
					<ProjectDocumentSection
						type="schedules"
						documents={schedules}
						onDocumentsChange={setSchedules}
						projectId={projectId}
					/>
					<ProjectDocumentSection
						type="photos"
						documents={photos}
						onDocumentsChange={setPhotos}
						projectId={projectId}
					/>
					<ProjectDocumentSection
						type="receipts"
						documents={receipts}
						onDocumentsChange={setReceipts}
						projectId={projectId}
					/>
				</div>
			</TabsContent>

			<TabsContent value="invoices" className="space-y-4">
				<ProjectInvoicesSection
					projectId={projectId}
					projectName={project.name}
				/>
			</TabsContent>

			<TabsContent value="defects" className="space-y-4">
				<FeatureGate feature="defects">
					<DefectListTab
						projectId={projectId}
						plans={plans}
						jobs={jobsForDefects}
					/>
				</FeatureGate>
			</TabsContent>

			<TabsContent value="budget" className="space-y-4">
				<ProjectBudgetTab
					projectId={projectId}
					jobs={jobsForBudget}
					projectBudget={project.budget}
				/>
			</TabsContent>

			<TabsContent value="reports" className="space-y-4">
				<FeatureGate feature="project_reports">
					<ProjectReportTab
						projectId={projectId}
						projectName={project.name}
					/>
				</FeatureGate>
			</TabsContent>

			<TabsContent value="site-diary" className="space-y-4">
				<BuilderSiteDiaryTab projectId={projectId} projectName={project.name} />
			</TabsContent>

			<TabsContent value="timesheets" className="space-y-4">
				<BuilderTimesheetsTab projectId={projectId} jobs={jobsForTimesheets} />
			</TabsContent>
		</>
	);
}

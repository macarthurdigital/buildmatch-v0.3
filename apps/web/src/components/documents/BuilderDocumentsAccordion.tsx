"use client";

import { FolderOpen, FileText, Briefcase } from "lucide-react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import JobDepository from "@/components/jobs/JobDepository";
import ProjectDocumentSection from "@/components/projects/ProjectDocumentSection";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import type { ProjectDocument } from "@/lib/projectTypes";

export interface ProjectWithJobs {
	id: string;
	name: string;
	address: string;
	plans: ProjectDocument[];
	schedules: ProjectDocument[];
	photos: ProjectDocument[];
	jobs: {
		id: string;
		title: string;
		trade_type: string;
	}[];
}

export interface BuilderDocumentsAccordionProps {
	projects: ProjectWithJobs[];
	onUpdateProjectDocs: (
		projectId: string,
		field: "plans" | "schedules" | "photos",
		docs: ProjectDocument[],
	) => void;
}

export function BuilderDocumentsAccordion({
	projects,
	onUpdateProjectDocs,
}: BuilderDocumentsAccordionProps) {
	return (
		<Accordion type="multiple" className="min-w-0 w-full">
			{projects.map((project) => (
				<AccordionItem key={project.id} value={project.id}>
					<AccordionTrigger className="min-h-[44px] py-4 hover:no-underline">
						<div className="flex min-w-0 flex-1 items-center gap-3 text-left">
							<FolderOpen className="h-5 w-5 shrink-0 text-primary" />
							<div className="min-w-0 flex-1">
								<h3 className="truncate font-semibold">{project.name}</h3>
								{project.address ? (
									<p className="truncate text-xs text-muted-foreground">
										{project.address}
									</p>
								) : null}
							</div>
						</div>
					</AccordionTrigger>
					<AccordionContent className="min-w-0 overflow-hidden pb-4 ">
						<div className="space-y-4">
							<Accordion type="single" collapsible className="min-w-0 w-full">
								<AccordionItem value="general">
									<AccordionTrigger className="min-h-[44px] py-3 hover:no-underline">
										<div className="flex min-w-0 flex-1 items-center gap-2 text-left">
											<FileText className="h-4 w-4 shrink-0 text-primary" />
											<span className="truncate font-medium text-sm">
												General Documents
											</span>
											<span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
												(Site plans, schedules, photos)
											</span>
										</div>
									</AccordionTrigger>
									<AccordionContent className="min-w-0 overflow-hidden pb-4">
										<div className="space-y-4">
											<ProjectDocumentSection
												type="plans"
												documents={project.plans}
												onDocumentsChange={(docs) =>
													onUpdateProjectDocs(project.id, "plans", docs)
												}
												projectId={project.id}
											/>
											<ProjectDocumentSection
												type="schedules"
												documents={project.schedules}
												onDocumentsChange={(docs) =>
													onUpdateProjectDocs(project.id, "schedules", docs)
												}
												projectId={project.id}
											/>
											<ProjectDocumentSection
												type="photos"
												documents={project.photos}
												onDocumentsChange={(docs) =>
													onUpdateProjectDocs(project.id, "photos", docs)
												}
												projectId={project.id}
											/>
										</div>
									</AccordionContent>
								</AccordionItem>
								<AccordionItem value="jobs">
									<AccordionTrigger className="min-h-[44px] py-3 hover:no-underline">
										<div className="flex min-w-0 flex-1 items-center gap-2 text-left">
											<Briefcase className="h-4 w-4 shrink-0 text-primary" />
											<span className="truncate font-medium text-sm">Jobs</span>
											<span className="shrink-0 text-xs text-muted-foreground">
												({project.jobs.length} job
												{project.jobs.length !== 1 ? "s" : ""})
											</span>
										</div>
									</AccordionTrigger>
									<AccordionContent className="min-w-0 overflow-hidden pb-4">
										<div className="space-y-2">
											{project.jobs.length === 0 ? (
												<p className="text-muted-foreground text-sm">
													No jobs in this project yet
												</p>
											) : (
												<Accordion type="single" collapsible className="min-w-0 w-full">
													{project.jobs.map((job) => (
														<AccordionItem key={job.id} value={job.id}>
															<AccordionTrigger className="min-h-[44px] py-3 hover:no-underline">
																<div className="min-w-0 flex-1 text-left">
																	<h4 className="truncate font-medium text-sm">
																		{job.title}
																	</h4>
																	<span className="text-muted-foreground text-xs">
																		{TRADE_TYPE_LABELS[job.trade_type as keyof typeof TRADE_TYPE_LABELS] ??
																			job.trade_type}
																	</span>
																</div>
															</AccordionTrigger>
															<AccordionContent className="min-w-0 overflow-hidden pb-4">
																<div className="min-w-0 overflow-hidden">
																	<JobDepository jobId={job.id} ownerType="builder" />
																</div>
															</AccordionContent>
														</AccordionItem>
													))}
												</Accordion>
											)}
										</div>
									</AccordionContent>
								</AccordionItem>
							</Accordion>
						</div>
					</AccordionContent>
				</AccordionItem>
			))}
		</Accordion>
	);
}

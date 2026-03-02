"use client";

import { Briefcase, FolderOpen, ChevronRight, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import JobDepository from "@/components/jobs/JobDepository";
import { useAcceptedJobsForDocuments } from "@/hooks/useAcceptedJobsForDocuments";
import { useAuth } from "@/hooks/useAuth";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import { useState } from "react";

export default function SubcontractorDocuments() {
	const { profile } = useAuth();
	const { jobs, loading } = useAcceptedJobsForDocuments(profile?.id);
	const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl">Document Depository</h1>
				<p className="text-muted-foreground">
					Manage your documents for each job
				</p>
			</div>

			{loading ? (
				<div className="flex justify-center py-12">
					<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
				</div>
			) : jobs.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<FolderOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<p className="text-muted-foreground">
							No active jobs with documents yet.
						</p>
						<p className="mt-1 text-muted-foreground text-sm">
							Once you have accepted jobs, your document depositories will appear
							here.
						</p>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-4">
					{jobs.map((job) => (
						<div key={job.id}>
							<Card
								className="cursor-pointer transition-shadow hover:shadow-md"
								onClick={() =>
									setExpandedJobId(expandedJobId === job.id ? null : job.id)
								}
							>
								<CardContent className="p-4">
									<div className="flex items-center justify-between">
										<div>
											<h3 className="font-semibold">{job.title}</h3>
											<div className="mt-1 flex items-center gap-3 text-muted-foreground text-sm">
												<span>
													{TRADE_TYPE_LABELS[job.trade_type as keyof typeof TRADE_TYPE_LABELS] ??
														job.trade_type}
												</span>
												<span>•</span>
												<span>{job.company_name || job.builder_name}</span>
											</div>
										</div>
										<ChevronRight
											className={`h-5 w-5 text-muted-foreground transition-transform ${expandedJobId === job.id ? "rotate-90" : ""}`}
										/>
									</div>
								</CardContent>
							</Card>
							{expandedJobId === job.id && (
								<div className="ml-2 mt-2">
									<JobDepository jobId={job.id} ownerType="subcontractor" />
								</div>
							)}
						</div>
					))}
				</div>
			)}
		</div>
	);
}

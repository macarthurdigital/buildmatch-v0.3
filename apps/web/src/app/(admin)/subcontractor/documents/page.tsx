"use client";

import { FolderOpen, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { SubcontractorDocumentsAccordion } from "@/components/documents/SubcontractorDocumentsAccordion";
import { useAcceptedJobsForDocuments } from "@/hooks/useAcceptedJobsForDocuments";
import { useAuth } from "@/hooks/useAuth";

export default function SubcontractorDocuments() {
	const { profile } = useAuth();
	const { jobs, loading } = useAcceptedJobsForDocuments(profile?.id);

	return (
		<div className="min-w-0 space-y-6">
			<div>
				<h1 className="text-2xl font-bold">Document Depository</h1>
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
						<p className="mt-1 text-sm text-muted-foreground">
							Once you have accepted jobs, your document depositories will appear
							here.
						</p>
					</CardContent>
				</Card>
			) : (
				<SubcontractorDocumentsAccordion jobs={jobs} />
			)}
		</div>
	);
}

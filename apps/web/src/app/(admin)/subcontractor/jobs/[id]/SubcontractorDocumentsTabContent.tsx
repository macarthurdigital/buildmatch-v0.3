"use client";

import JobDocumentsSection from "@/components/jobs/JobDocumentsSection";
import JobDepository from "@/components/jobs/JobDepository";
import type { SubcontractorDocumentsTabContentProps } from "./types";

/**
 * Documents tab content for subcontractor job detail.
 * Renders project documents and document depository when bid is accepted; otherwise a short message.
 */
export function SubcontractorDocumentsTabContent({
	bidAccepted,
	job,
	onRefresh,
}: SubcontractorDocumentsTabContentProps) {
	return (
		<div className="min-w-0 space-y-6">
			{bidAccepted && job && (
				<>
					<JobDocumentsSection
						jobId={job.id}
						isBuilder={false}
						onRefresh={onRefresh}
					/>
					<JobDepository jobId={job.id} ownerType="subcontractor" />
				</>
			)}
			{!bidAccepted && (
				<p className="text-muted-foreground text-center py-8">
					Project documents and the document depository are available after your bid is accepted.
				</p>
			)}
		</div>
	);
}

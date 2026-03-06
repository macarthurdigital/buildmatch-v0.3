"use client";

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import JobHistoryTable from "@/components/job-history/JobHistoryTable";
import type { SubcontractorJobHistoryTabContentProps } from "./types";

/**
 * Job history tab content for subcontractor job detail.
 * Renders chronological job activity table.
 */
export function SubcontractorJobHistoryTabContent({
	job,
	jobHistoryEntries,
	jobHistoryLoading,
}: SubcontractorJobHistoryTabContentProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Job history</CardTitle>
				<CardDescription>
					Chronological activity for this job: creation, bids, milestones, payments, refunds, and more.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<JobHistoryTable
					entries={jobHistoryEntries}
					loading={jobHistoryLoading}
				/>
			</CardContent>
		</Card>
	);
}

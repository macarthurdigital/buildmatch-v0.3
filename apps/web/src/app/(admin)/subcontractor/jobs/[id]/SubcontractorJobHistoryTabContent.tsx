"use client";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import JobHistoryTable from "@/components/job-history/JobHistoryTable";
import { RefundRequestsSection } from "@/components/refunds/RefundRequestsSection";
import type { SubcontractorJobHistoryTabContentProps } from "./types";

/**
 * Job history tab content for subcontractor job detail.
 * Renders refund requests section and chronological job activity table with "Request refund" CTA.
 */
export function SubcontractorJobHistoryTabContent({
	job,
	jobHistoryEntries,
	jobHistoryLoading,
	onSuccess,
	onOpenRefundRequest,
}: SubcontractorJobHistoryTabContentProps) {
	return (
		<>
			{job && (
				<RefundRequestsSection
					jobId={job.id}
					onSuccess={onSuccess}
				/>
			)}
			<Card>
				<CardHeader className="flex flex-row items-start justify-between gap-4">
					<div>
						<CardTitle>Job history</CardTitle>
						<CardDescription>
							Chronological activity for this job: creation, bids, milestones, payments, refunds, and more.
						</CardDescription>
					</div>
					<Button
						variant="outline"
						size="sm"
						onClick={onOpenRefundRequest}
					>
						Request refund
					</Button>
				</CardHeader>
				<CardContent>
					<JobHistoryTable
						entries={jobHistoryEntries}
						loading={jobHistoryLoading}
					/>
				</CardContent>
			</Card>
		</>
	);
}

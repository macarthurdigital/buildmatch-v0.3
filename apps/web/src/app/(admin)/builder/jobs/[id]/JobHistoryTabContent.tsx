import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import JobHistoryTable from "@/components/job-history/JobHistoryTable";
import type { JobHistoryEntry } from "@/lib/types";

interface JobHistoryTabContentProps {
	pendingRefundRequestsCount: number;
	onOpenRefundRequests: () => void;
	jobHistoryEntries: JobHistoryEntry[];
	jobHistoryLoading: boolean;
}

export function JobHistoryTabContent({
	pendingRefundRequestsCount,
	onOpenRefundRequests,
	jobHistoryEntries,
	jobHistoryLoading,
}: JobHistoryTabContentProps) {
	return (
		<>
			{pendingRefundRequestsCount > 0 && (
				<Alert className="mb-4">
					<AlertTitle>
						{pendingRefundRequestsCount === 1
							? "1 refund request"
							: `${pendingRefundRequestsCount} refund requests`}
					</AlertTitle>
					<AlertDescription className="mt-1 flex flex-wrap items-center gap-2">
						<span>
							A subcontractor has requested a refund. Review and respond below.
						</span>
						<Button size="sm" onClick={onOpenRefundRequests}>
							View and respond
						</Button>
					</AlertDescription>
				</Alert>
			)}
			<Card>
				<CardHeader>
					<CardTitle>Job history</CardTitle>
					<CardDescription>
						Chronological activity for this job: creation, bids, milestones,
						payments, refunds, and more.
					</CardDescription>
				</CardHeader>
				<CardContent className="px-0">
					<JobHistoryTable
						entries={jobHistoryEntries}
						loading={jobHistoryLoading}
					/>
				</CardContent>
			</Card>
		</>
	);
}

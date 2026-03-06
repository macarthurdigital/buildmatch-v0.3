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
	pendingRefundRequestsCount?: number;
	onOpenRefundRequests?: () => void;
	jobHistoryEntries: JobHistoryEntry[];
	jobHistoryLoading: boolean;
}

export function JobHistoryTabContent({
	jobHistoryEntries,
	jobHistoryLoading,
}: JobHistoryTabContentProps) {
	return (
		<>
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

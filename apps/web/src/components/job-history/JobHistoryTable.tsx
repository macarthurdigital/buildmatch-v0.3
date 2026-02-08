"use client";

import { format } from "date-fns";
import type { JobHistoryEntry, JobHistoryEventType } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

const TYPE_LABELS: Record<JobHistoryEventType, string> = {
	job_created: "Job created",
	bid_submitted: "Bid submitted",
	bid_accepted: "Bid accepted",
	bid_rejected: "Bid rejected",
	milestones_created: "Milestones created",
	site_visit_requested: "Site visit requested",
	site_visit_accepted: "Site visit accepted",
	site_visit_rejected: "Site visit rejected",
	milestone_work_complete: "Work complete",
	milestone_approved: "Milestone approved",
	time_log_submitted: "Timesheet submitted",
	time_log_approved: "Timesheet approved",
	variation_requested: "Variation requested",
	variation_approved: "Variation approved",
	variation_rejected: "Variation rejected",
	payment: "Payment",
	refund: "Refund",
	refund_requested: "Refund requested",
	refund_proposed: "Refund proposed",
	refund_approved: "Refund approved",
	refund_declined: "Refund declined",
	completion_requested: "Completion requested",
	completion_approved: "Completion approved",
};

interface JobHistoryTableProps {
	entries: JobHistoryEntry[];
	loading?: boolean;
}

export default function JobHistoryTable({
	entries,
	loading = false,
}: JobHistoryTableProps) {
	if (loading) {
		return (
			<div className="flex items-center justify-center py-12 text-muted-foreground">
				Loading…
			</div>
		);
	}

	if (entries.length === 0) {
		return (
			<div className="py-12 text-center text-muted-foreground">
				No job activity yet.
			</div>
		);
	}

	return (
		<div className="overflow-x-auto rounded-md border">
			<Table className="min-w-[600px]">
				<TableHeader>
					<TableRow>
						<TableHead>Date & time</TableHead>
						<TableHead>Description</TableHead>
						<TableHead>Type</TableHead>
						<TableHead className="text-right">Amount</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{entries.map((entry) => (
						<TableRow key={entry.id}>
							<TableCell className="whitespace-nowrap">
								{format(new Date(entry.date), "dd MMM yyyy, HH:mm")}
							</TableCell>
							<TableCell>{entry.description}</TableCell>
							<TableCell>
								<Badge
									variant={
										entry.type === "payment"
											? "default"
											: entry.type === "refund"
												? "secondary"
												: "outline"
									}
								>
									{TYPE_LABELS[entry.type] ?? entry.type}
								</Badge>
							</TableCell>
							<TableCell className="text-right">
								{entry.amount != null ? (
									<span
										className={`font-medium ${
											entry.amount >= 0
												? "text-green-600"
												: "text-destructive"
										}`}
									>
										{entry.amount >= 0 ? "+" : ""}$
										{Math.abs(entry.amount).toLocaleString()}
									</span>
								) : (
									<span className="text-muted-foreground">—</span>
								)}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}

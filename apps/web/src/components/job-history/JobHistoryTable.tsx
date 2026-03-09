"use client";

import { format } from "date-fns";
import type { JobHistoryEntry, JobHistoryEventType } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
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
	variation_requested: "Variation proposed",
	variation_approved: "Variation fully approved",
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

function getBadgeVariant(type: JobHistoryEventType) {
	if (type === "payment") return "default";
	if (type === "refund") return "secondary";
	return "outline";
}

function renderAmount(amount: number | null | undefined) {
	if (amount == null) {
		return <span className="text-muted-foreground">—</span>;
	}
	return (
		<span
			className={`font-medium ${
				amount >= 0 ? "text-green-600" : "text-destructive"
			}`}
		>
			{amount >= 0 ? "+" : ""}${Math.abs(amount).toLocaleString()}
		</span>
	);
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
		<>
			{/* Accordion view for small screens */}
			<div className="min-w-0  md:hidden">
				<Accordion type="single" collapsible className="w-full">
					{entries.map((entry) => {
						const formattedDate = format(
							new Date(entry.date),
							"dd MMM yyyy, HH:mm",
						);
						return (
							<AccordionItem key={entry.id} value={entry.id} className="">
								<AccordionTrigger className="min-w-0 px-4">
									<div className="flex min-w-0 flex-1 items-center justify-between gap-2 ">
										<div className="flex min-w-0 shrink items-center gap-2 text-[0.8rem]">
											<Badge variant={getBadgeVariant(entry.type)}>
												{TYPE_LABELS[entry.type] ?? entry.type}
											</Badge>
											
										</div>
										<span className="shrink-0 text-[0.7rem] text-muted-foreground">
											{formattedDate}
										</span>
									</div>
								</AccordionTrigger>
								<AccordionContent className="px-4 pb-4">
									<div className="space-y-3 text-sm">
										<div>
											<span className="text-muted-foreground">Date & time:</span>{" "}
											<span className="font-medium">{formattedDate}</span>
										</div>
										<div>
											<span className="text-muted-foreground">Description:</span>{" "}
											<span>{entry.description}</span>
										</div>
										<div>
											<span className="text-muted-foreground">Type:</span>{" "}
											<Badge variant={getBadgeVariant(entry.type)}>
												{TYPE_LABELS[entry.type] ?? entry.type}
											</Badge>
										</div>
										<div>
											<span className="text-muted-foreground">Amount:</span>{" "}
											{renderAmount(entry.amount)}
										</div>
									</div>
								</AccordionContent>
							</AccordionItem>
						);
					})}
				</Accordion>
			</div>

			{/* Table view for medium screens and up */}
			<div className="hidden overflow-x-auto rounded-md md:block p-4">
				<Table className="min-w-[600px] ">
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
									<Badge variant={getBadgeVariant(entry.type)}>
										{TYPE_LABELS[entry.type] ?? entry.type}
									</Badge>
								</TableCell>
								<TableCell className="text-right">
									{renderAmount(entry.amount)}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</>
	);
}

"use client";

import { format } from "date-fns";
import { Calendar, CheckCircle2, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface SiteVisitRequest {
	id: string;
	job_id: string;
	subcontractor_id: string;
	proposed_dates: string[];
	time_slots?: Record<string, string> | null;
	accepted_date: string | null;
	status: "pending" | "accepted" | "rejected" | "completed";
	builder_notes: string | null;
	subcontractor_notes: string | null;
	created_at: string;
}

interface SiteVisitStatusProps {
	request: SiteVisitRequest;
	onCancel?: () => void;
	showActions?: boolean;
}

const statusConfig = {
	pending: {
		icon: Clock,
		label: "Pending",
		variant: "secondary" as const,
		color: "text-yellow-600",
	},
	accepted: {
		icon: CheckCircle2,
		label: "Accepted",
		variant: "default" as const,
		color: "text-green-600",
	},
	rejected: {
		icon: XCircle,
		label: "Rejected",
		variant: "destructive" as const,
		color: "text-red-600",
	},
	completed: {
		icon: CheckCircle2,
		label: "Completed",
		variant: "outline" as const,
		color: "text-muted-foreground",
	},
};

// Helper to format time slot string (e.g., "09:00-12:00" -> "9am - 12pm")
const formatTimeSlot = (slot: string): string => {
	const [start, end] = slot.split("-");
	const formatTime = (time: string): string => {
		const [hours, minutes] = time.split(":").map(Number);
		const period = hours >= 12 ? "pm" : "am";
		const displayHour = hours > 12 ? hours - 12 : hours === 0 ? 12 : hours;
		return minutes === 0
			? `${displayHour}${period}`
			: `${displayHour}:${minutes.toString().padStart(2, "0")}${period}`;
	};
	return `${formatTime(start)} - ${formatTime(end)}`;
};

export default function SiteVisitStatus({
	request,
	onCancel,
	showActions = true,
}: SiteVisitStatusProps) {
	const config = statusConfig[request.status];
	const StatusIcon = config.icon;

	return (
		<div className="space-y-3 rounded-lg border p-4">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-2 font-medium text-sm">
					<Calendar className="h-4 w-4" />
					Site Visit Request
				</div>
				<Badge variant={config.variant} className="flex items-center gap-1">
					<StatusIcon className="h-3 w-3" />
					{config.label}
				</Badge>
			</div>

			{request.status === "accepted" && request.accepted_date ? (
				<div className="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-950/30">
					<p className="font-medium text-green-800 text-sm dark:text-green-300">
						Confirmed:{" "}
						{format(new Date(request.accepted_date), "EEEE, MMMM d, yyyy")}
					</p>
					{request.time_slots?.[request.accepted_date] && (
						<p className="mt-1 text-green-700 text-xs dark:text-green-400">
							Time: {formatTimeSlot(request.time_slots[request.accepted_date])}
						</p>
					)}
					{request.builder_notes && (
						<p className="mt-1 text-green-700 text-xs dark:text-green-400">
							Builder notes: {request.builder_notes}
						</p>
					)}
					<p className="mt-2 border-green-200 border-t pt-2 text-green-700/70 text-xs dark:border-green-800 dark:text-green-400/70">
						This site visit was scheduled via BuildMatch. Any work arising must
						be quoted and paid through the platform.
					</p>
				</div>
			) : request.status === "rejected" ? (
				<div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-950/30">
					<p className="text-red-800 text-sm dark:text-red-300">
						Your site visit request was declined.
						{request.builder_notes && ` Reason: ${request.builder_notes}`}
					</p>
				</div>
			) : (
				<div>
					<p className="mb-2 text-muted-foreground text-xs">
						Proposed Dates & Times:
					</p>
					<div className="space-y-1.5">
						{request.proposed_dates.map((date) => {
							const timeSlot = request.time_slots?.[date];
							return (
								<div key={date} className="flex flex-wrap items-center gap-2">
									<Badge
										variant="outline"
										className="flex items-center gap-1 text-xs"
									>
										<Calendar className="h-3 w-3" />
										{format(new Date(date), "EEE, MMM d")}
									</Badge>
									{timeSlot && (
										<span className="flex items-center gap-1 text-muted-foreground text-xs">
											<Clock className="h-3 w-3" />
											{formatTimeSlot(timeSlot)}
										</span>
									)}
								</div>
							);
						})}
					</div>
				</div>
			)}

			{request.subcontractor_notes && request.status === "pending" && (
				<div className="text-muted-foreground text-xs">
					<p className="font-medium">Your notes:</p>
					<p>{request.subcontractor_notes}</p>
				</div>
			)}

			{showActions && request.status === "pending" && onCancel && (
				<div className="flex gap-2">
					<Button variant="ghost" size="sm" onClick={onCancel}>
						Cancel Request
					</Button>
				</div>
			)}
		</div>
	);
}

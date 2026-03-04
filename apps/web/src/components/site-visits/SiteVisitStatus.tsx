import { format } from "date-fns";
import { Calendar, CheckCircle2, Clock, MapPin, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toDateKey, parseLocalDateString } from "./utils";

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
	onEdit?: () => void;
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
	onEdit,
	onCancel,
	showActions = true,
}: SiteVisitStatusProps) {
	const config = statusConfig[request.status];
	const StatusIcon = config.icon;

	return (
		<Card>
			<CardHeader className="pb-3">
				<div className="flex items-center justify-between">
					<CardTitle className="flex items-center gap-2 text-lg">
						<Calendar className="h-5 w-5" />
						Site Visit Request
					</CardTitle>
					<Badge variant={config.variant} className="flex items-center gap-1">
						<StatusIcon className="h-3 w-3" />
						{config.label}
					</Badge>
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				{request.status === "accepted" && request.accepted_date ? (
					<div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-950/30">
						<p className="font-medium text-green-800 text-sm dark:text-green-300">
							Confirmed Visit Date
						</p>
						<p className="font-bold text-green-900 text-lg dark:text-green-100">
							{format(parseLocalDateString(request.accepted_date), "EEEE, MMMM d, yyyy")}
						</p>
						{request.time_slots?.[toDateKey(request.accepted_date)] && (
							<p className="mt-1 text-green-700 text-sm dark:text-green-400">
								Time:{" "}
								{formatTimeSlot(request.time_slots[toDateKey(request.accepted_date)])}
							</p>
						)}
						{request.builder_notes && (
							<p className="mt-2 text-green-700 text-sm dark:text-green-400">
								Builder notes: {request.builder_notes}
							</p>
						)}
					</div>
				) : request.status === "rejected" ? (
					<div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950/30">
						<p className="text-red-800 text-sm dark:text-red-300">
							Your site visit request was declined.
							{request.builder_notes && ` Reason: ${request.builder_notes}`}
						</p>
					</div>
				) : (
					<div>
						<p className="mb-2 text-muted-foreground text-sm">
							Proposed Dates & Times:
						</p>
						<div className="space-y-2">
							{request.proposed_dates.map((date) => {
								const timeSlot = request.time_slots?.[toDateKey(date)];
								// #region agent log
								const d = new Date(date);
								fetch('http://127.0.0.1:7245/ingest/111bf7d5-1afd-40bb-9c6e-53ee92e52510',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'1af01a'},body:JSON.stringify({sessionId:'1af01a',location:'SiteVisitStatus.tsx:proposed_dates',message:'Display proposed date',data:{raw:date,formatted:format(d,'EEE, MMM d'),localD:d.getDate(),tzOffsetMin:d.getTimezoneOffset()},timestamp:Date.now(),hypothesisId:'H1'})}).catch(()=>{});
								// #endregion
								return (
									<div key={date} className="flex flex-wrap items-center gap-2">
										<Badge
											variant="outline"
											className="flex items-center gap-1"
										>
											<Calendar className="h-3 w-3" />
											{format(parseLocalDateString(date), "EEE, MMM d")}
										</Badge>
										{timeSlot && (
											<span className="flex items-center gap-1 text-muted-foreground text-sm">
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
					<div className="text-muted-foreground text-sm">
						<p className="font-medium">Your notes:</p>
						<p>{request.subcontractor_notes}</p>
					</div>
				)}

				{showActions && request.status === "pending" && (
					<div className="flex gap-2 pt-2">
						{onEdit && (
							<Button variant="outline" size="sm" onClick={onEdit}>
								Edit Dates
							</Button>
						)}
						{onCancel && (
							<Button variant="ghost" size="sm" onClick={onCancel}>
								Cancel Request
							</Button>
						)}
					</div>
				)}
			</CardContent>
		</Card>
	);
}

"use client";
import { format } from "date-fns";
import {
	Briefcase,
	Calendar,
	Clock,
	ExternalLink,
	Eye,
	FileText,
	MapPin,
	Pencil,
	Trash2,
	Truck,
	User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";

interface EventDetailSheetProps {
	event: {
		id: string;
		type: "custom" | "site_visit" | "job_start" | "diary" | "delivery";
		title: string;
		time?: string;
		location?: string;
		data: any;
	} | null;
	onClose: () => void;
	onEdit?: (event: any) => void;
	onDelete?: (eventId: string) => void;
	userRole: "builder" | "subcontractor";
}

const eventTypeBadge: Record<
	string,
	{
		label: string;
		variant: "default" | "secondary" | "outline" | "destructive";
	}
> = {
	custom: { label: "Event", variant: "secondary" },
	site_visit: { label: "Site Visit", variant: "default" },
	job_start: { label: "Job Start", variant: "default" },
	diary: { label: "Site Diary", variant: "outline" },
	delivery: { label: "Delivery", variant: "default" },
};

export default function EventDetailSheet({
	event,
	onClose,
	onEdit,
	onDelete,
	userRole,
}: EventDetailSheetProps) {
	const router = useRouter();

	if (!event) return null;

	const isEditable = event.type === "custom" || event.type === "delivery";
	const badge = eventTypeBadge[event.type] || eventTypeBadge.custom;
	const data = event.data;

	// Get job ID for navigation
	const getJobId = (): string | null => {
		if (event.type === "job_start") return data.id;
		if (event.type === "site_visit") return data.job_id;
		if ((event.type === "custom" || event.type === "delivery") && data.job_id)
			return data.job_id;
		return null;
	};

	const jobId = getJobId();
	const jobPath =
		userRole === "builder"
			? `/builder/jobs/${jobId}`
			: `/subcontractor/jobs/${jobId}`;

	// Truncate description for preview
	const truncateText = (text: string, maxLength = 150) => {
		if (!text || text.length <= maxLength) return text;
		return text.substring(0, maxLength).trim() + "...";
	};

	const getEventDate = () => {
		if (event.type === "custom" || event.type === "delivery")
			return data.event_date;
		if (event.type === "site_visit") return data.accepted_date;
		if (event.type === "job_start") return data.start_date;
		if (event.type === "diary") return data.entry_date;
		return null;
	};

	const eventDate = getEventDate();

	return (
		<Sheet open={!!event} onOpenChange={(open) => !open && onClose()}>
			<SheetContent className="sm:max-w-[400px]">
				<SheetHeader>
					<div className="mb-2 flex items-center gap-2">
						<Badge variant={badge.variant}>{badge.label}</Badge>
					</div>
					<SheetTitle className="text-left">{event.title}</SheetTitle>
					<SheetDescription className="text-left">
						{eventDate && format(new Date(eventDate), "EEEE, MMMM d, yyyy")}
					</SheetDescription>
				</SheetHeader>

				<div className="mt-6 space-y-4">
					{/* Time */}
					{event.time && (
						<div className="flex items-center gap-3 text-sm">
							<Clock className="h-4 w-4 text-muted-foreground" />
							<span>
								{event.time.substring(0, 5)}
								{data.end_time && ` - ${data.end_time.substring(0, 5)}`}
							</span>
						</div>
					)}

					{/* All day indicator */}
					{isEditable && data.all_day && (
						<div className="flex items-center gap-3 text-sm">
							<Calendar className="h-4 w-4 text-muted-foreground" />
							<span>All day</span>
						</div>
					)}

					{/* Delivery icon indicator */}
					{event.type === "delivery" && (
						<div className="flex items-center gap-3 text-sm">
							<Truck className="h-4 w-4 text-muted-foreground" />
							<span>Delivery</span>
						</div>
					)}

					{/* Location */}
					{event.location && (
						<div className="flex items-center gap-3 text-sm">
							<MapPin className="h-4 w-4 text-muted-foreground" />
							<span>{event.location}</span>
						</div>
					)}

					{/* Type-specific details */}
					{event.type === "site_visit" && (
						<>
							{/* Job title for site visit */}
							{data.job?.title && (
								<div className="flex items-center gap-3 text-sm">
									<Briefcase className="h-4 w-4 text-muted-foreground" />
									<span className="font-medium">{data.job.title}</span>
								</div>
							)}
							{userRole === "builder" && data.subcontractor && (
								<div className="flex items-center gap-3 text-sm">
									<User className="h-4 w-4 text-muted-foreground" />
									<span>
										{data.subcontractor.full_name}
										{data.subcontractor.company_name &&
											` (${data.subcontractor.company_name})`}
									</span>
								</div>
							)}
							{data.builder_notes && (
								<div className="rounded-lg bg-muted p-3 text-sm">
									<p className="mb-1 font-medium text-muted-foreground">
										Notes
									</p>
									<p>{data.builder_notes}</p>
								</div>
							)}
						</>
					)}

					{event.type === "job_start" && (
						<>
							{/* Trade type badge */}
							{data.trade_type && (
								<div className="flex items-center gap-3 text-sm">
									<Briefcase className="h-4 w-4 text-muted-foreground" />
									<Badge variant="outline" className="capitalize">
										{data.trade_type.replace(/_/g, " ")}
									</Badge>
								</div>
							)}

							{/* Assigned subcontractor */}
							{data.accepted_subcontractor && (
								<div className="flex items-center gap-3 text-sm">
									<User className="h-4 w-4 text-muted-foreground" />
									<span>
										{data.accepted_subcontractor.full_name}
										{data.accepted_subcontractor.company_name &&
											` (${data.accepted_subcontractor.company_name})`}
									</span>
								</div>
							)}

							{/* Job description/scope */}
							{data.description && (
								<div className="rounded-lg bg-muted p-3 text-sm">
									<p className="mb-1 flex items-center gap-2 font-medium text-muted-foreground">
										<FileText className="h-3.5 w-3.5" />
										Job Scope
									</p>
									<p className="text-muted-foreground">
										{truncateText(data.description)}
									</p>
								</div>
							)}
						</>
					)}

					{event.type === "diary" && (
						<>
							{data.weather_conditions && (
								<div className="rounded-lg bg-muted p-3 text-sm">
									<p className="mb-1 font-medium text-muted-foreground">
										Weather
									</p>
									<p>{data.weather_conditions}</p>
								</div>
							)}
							{data.notes && (
								<div className="rounded-lg bg-muted p-3 text-sm">
									<p className="mb-1 font-medium text-muted-foreground">
										Notes
									</p>
									<p>{data.notes}</p>
								</div>
							)}
							{data.attendees && data.attendees.length > 0 && (
								<div className="rounded-lg bg-muted p-3 text-sm">
									<p className="mb-2 font-medium text-muted-foreground">
										On Site ({data.attendees.length})
									</p>
									<div className="space-y-1">
										{data.attendees.map((attendee: any) => (
											<div key={attendee.id} className="text-sm">
												{attendee.subcontractor?.full_name || attendee.name}
												{(attendee.subcontractor?.company_name ||
													attendee.company) && (
													<span className="ml-1 text-muted-foreground">
														(
														{attendee.subcontractor?.company_name ||
															attendee.company}
														)
													</span>
												)}
											</div>
										))}
									</div>
								</div>
							)}
						</>
					)}

					{/* Description for custom/delivery events */}
					{isEditable && data.description && (
						<div className="rounded-lg bg-muted p-3 text-sm">
							<p className="mb-1 font-medium text-muted-foreground">
								Description
							</p>
							<p>{data.description}</p>
						</div>
					)}

					{/* Linked job */}
					{isEditable && data.job && (
						<div className="flex items-center gap-3 text-sm">
							<Briefcase className="h-4 w-4 text-muted-foreground" />
							<span>Linked to: {data.job.title}</span>
						</div>
					)}
				</div>

				{/* View Job button for job-related events */}
				{jobId && (
					<div className="mt-6">
						<Button
							variant="default"
							className="w-full"
							onClick={() => {
								onClose();
								router.push(jobPath);
							}}
						>
							<ExternalLink className="mr-2 h-4 w-4" />
							View Job
						</Button>
					</div>
				)}

				{/* Actions for editable events (custom and delivery) */}
				{isEditable && (
					<div className="mt-4 flex gap-2">
						{onEdit && (
							<Button
								variant="outline"
								className="flex-1"
								onClick={() => onEdit(event)}
							>
								<Pencil className="mr-2 h-4 w-4" />
								Edit
							</Button>
						)}
						{onDelete && (
							<AlertDialog>
								<AlertDialogTrigger asChild>
									<Button variant="destructive" size="icon">
										<Trash2 className="h-4 w-4" />
									</Button>
								</AlertDialogTrigger>
								<AlertDialogContent>
									<AlertDialogHeader>
										<AlertDialogTitle>Delete Event</AlertDialogTitle>
										<AlertDialogDescription>
											Are you sure you want to delete this event? This action
											cannot be undone.
										</AlertDialogDescription>
									</AlertDialogHeader>
									<AlertDialogFooter>
										<AlertDialogCancel>Cancel</AlertDialogCancel>
										<AlertDialogAction onClick={() => onDelete(event.id)}>
											Delete
										</AlertDialogAction>
									</AlertDialogFooter>
								</AlertDialogContent>
							</AlertDialog>
						)}
					</div>
				)}
			</SheetContent>
		</Sheet>
	);
}

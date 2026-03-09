import { format } from "date-fns";
import { Calendar, Check, Clock, User, X } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SiteVisitRequest } from "./SiteVisitStatus";
import SiteVisitRequestDialog from "./SiteVisitRequestDialog";
import {
	isAwaitingResponseFrom,
	parseLocalDateString,
	toDateKey,
} from "./utils";
import { SubcontractorProfileLink } from "@/components/profile/SubcontractorProfileLink";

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

interface BuilderSiteVisitCardProps {
	request: SiteVisitRequest & {
		subcontractor?: {
			id: string;
			full_name: string;
			company_name: string | null;
		};
	};
	onAccept: (
		requestId: string,
		acceptedDate: string,
		notes: string,
	) => Promise<void>;
	onCounter: (
		requestId: string,
		dates: Date[],
		notes: string,
		timeSlots?: Record<string, string>,
	) => Promise<void>;
	onReject: (requestId: string, notes: string) => Promise<void>;
	loading?: boolean;
}

export default function BuilderSiteVisitCard({
	request,
	onAccept,
	onCounter,
	onReject,
	loading = false,
}: BuilderSiteVisitCardProps) {
	const [showAcceptDialog, setShowAcceptDialog] = useState(false);
	const [showCounterDialog, setShowCounterDialog] = useState(false);
	const [showRejectDialog, setShowRejectDialog] = useState(false);
	const [selectedDate, setSelectedDate] = useState<string | null>(null);
	const [notes, setNotes] = useState("");
	const awaitingBuilder = isAwaitingResponseFrom(
		request.response_required_from,
		"builder",
	);
	const latestNotes =
		request.last_proposed_by === "builder"
			? request.builder_notes
			: request.subcontractor_notes;
	const latestNotesLabel =
		request.last_proposed_by === "builder"
			? "Your notes"
			: "Subcontractor notes";

	const handleAccept = async () => {
		if (!selectedDate) return;
		await onAccept(request.id, selectedDate, notes);
		setShowAcceptDialog(false);
		setSelectedDate(null);
		setNotes("");
	};

	const handleReject = async () => {
		await onReject(request.id, notes);
		setShowRejectDialog(false);
		setNotes("");
	};

	const handleCounter = async (
		dates: Date[],
		counterNotes: string,
		timeSlots?: Record<string, string>,
	) => {
		await onCounter(request.id, dates, counterNotes, timeSlots);
		setShowCounterDialog(false);
	};

	if (request.status !== "pending") {
		return (
			<Card className="opacity-60">
				<CardContent className="pt-4">
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-3">
							<div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
								<User className="h-5 w-5" />
							</div>
							<div>
								{request.subcontractor?.id ? (
									<>
										<p className="font-medium">
											<SubcontractorProfileLink
												profileId={request.subcontractor.id}
												displayName={request.subcontractor.full_name}
												companyName={request.subcontractor.company_name}
											/>
										</p>
									</>
								) : (
									<p className="font-medium">
										{request.subcontractor?.full_name}
									</p>
								)}
								<p className="text-muted-foreground text-sm">
									{request.status === "accepted"
										? `Visit: ${format(parseLocalDateString(request.accepted_date!), "MMM d, yyyy")}`
										: "Request rejected"}
								</p>
							</div>
						</div>
						<Badge
							variant={request.status === "accepted" ? "default" : "secondary"}
						>
							{request.status === "accepted" ? "Confirmed" : "Declined"}
						</Badge>
					</div>
				</CardContent>
			</Card>
		);
	}

	return (
		<>
			<Card>
				<CardContent className="pt-4">
					<div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
						<div className="flex items-center gap-3">
							<div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
								<User className="h-5 w-5 text-primary" />
							</div>
							<div>
								{request.subcontractor?.id ? (
									<>
										<p className="font-medium">
											<SubcontractorProfileLink
												profileId={request.subcontractor.id}
												displayName={request.subcontractor.full_name}
												companyName={request.subcontractor.company_name}
											/>
										</p>
										{request.subcontractor?.company_name && (
											<p className="text-muted-foreground text-sm">
												<SubcontractorProfileLink
													profileId={request.subcontractor.id}
													displayName={request.subcontractor.company_name}
													className="text-muted-foreground hover:text-primary text-sm"
												/>
											</p>
										)}
									</>
								) : (
									<>
										<p className="font-medium">
											{request.subcontractor?.full_name}
										</p>
										{request.subcontractor?.company_name && (
											<p className="text-muted-foreground text-sm">
												{request.subcontractor.company_name}
											</p>
										)}
									</>
								)}
							</div>
						</div>
						<Badge
							variant="secondary"
							className="flex w-fit items-center gap-1"
						>
							<Clock className="h-3 w-3" />
							{awaitingBuilder
								? "Awaiting your response"
								: "Waiting for subcontractor"}
						</Badge>
					</div>

					<div className="mt-4">
						<p className="mb-2 text-muted-foreground text-sm">
							Available dates & times:
						</p>
						<div className="flex flex-wrap gap-2">
							{request.proposed_dates.map((date) => {
								const timeSlot = request.time_slots?.[toDateKey(date)];
								const timeDisplay = timeSlot ? formatTimeSlot(timeSlot) : null;
								// #region agent log
								const _d = new Date(date);
								fetch('http://127.0.0.1:7245/ingest/111bf7d5-1afd-40bb-9c6e-53ee92e52510',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'1af01a'},body:JSON.stringify({sessionId:'1af01a',location:'BuilderSiteVisitCard.tsx:proposed_dates',message:'Display proposed date (builder)',data:{raw:date,formatted:format(_d,'EEE, MMM d'),localD:_d.getDate(),tzOffsetMin:_d.getTimezoneOffset()},timestamp:Date.now(),hypothesisId:'H5'})}).catch(()=>{});
								// #endregion
								return (
									<Badge
										key={date}
										variant="outline"
										className="flex items-center gap-1 py-1.5"
									>
										<Calendar className="h-3 w-3" />
										<span>{format(parseLocalDateString(date), "EEE, MMM d")}</span>
										{timeDisplay && (
											<span className="ml-1 text-muted-foreground">
												({timeDisplay})
											</span>
										)}
									</Badge>
								);
							})}
						</div>
					</div>

					{latestNotes && (
						<p className="mt-3 text-muted-foreground text-sm italic">
							{latestNotesLabel}: "{latestNotes}"
						</p>
					)}

					{!awaitingBuilder && (
						<p className="mt-3 text-muted-foreground text-sm">
							You proposed alternative dates. Waiting for the subcontractor to
							confirm one or counter back.
						</p>
					)}

					{awaitingBuilder && (
						<div className="mt-4 flex gap-2">
							<Button
								size="sm"
								onClick={() => setShowAcceptDialog(true)}
								disabled={loading}
							>
								<Check className="mr-1 h-4 w-4" />
								Accept
							</Button>
							<Button
								size="sm"
								variant="outline"
								onClick={() => setShowCounterDialog(true)}
								disabled={loading}
							>
								Counter Propose
							</Button>
							<Button
								size="sm"
								variant="outline"
								onClick={() => setShowRejectDialog(true)}
								disabled={loading}
							>
								<X className="mr-1 h-4 w-4" />
								Decline
							</Button>
						</div>
					)}
				</CardContent>
			</Card>

		{/* Accept Dialog */}
		<Dialog open={showAcceptDialog} onOpenChange={setShowAcceptDialog}>
			<DialogContent className="sm:max-w-sm">
				<DialogHeader>
					<DialogTitle>Confirm Site Visit</DialogTitle>
					<DialogDescription>
						Select a date for {request.subcontractor?.full_name}'s visit.
					</DialogDescription>
				</DialogHeader>
				<div className="space-y-3 py-2">
					<div className="space-y-1.5">
						<Label>Visit Date & Time</Label>
						<div className="grid gap-1.5">
							{request.proposed_dates.map((date) => {
								const timeSlot = request.time_slots?.[toDateKey(date)];
								const timeDisplay = timeSlot
									? formatTimeSlot(timeSlot)
									: null;
								return (
									<Button
										key={date}
										variant={selectedDate === date ? "default" : "outline"}
										className="justify-start text-left"
										onClick={() => setSelectedDate(date)}
									>
										<Calendar className="mr-2 h-4 w-4 shrink-0" />
										<span>
											{format(parseLocalDateString(date), "EEE, MMM d, yyyy")}
										</span>
										{timeDisplay && (
											<span className="ml-2 text-sm opacity-80">
												({timeDisplay})
											</span>
										)}
									</Button>
								);
							})}
						</div>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor="accept-notes">Notes (optional)</Label>
						<Textarea
							id="accept-notes"
							placeholder="Access details, meeting point, etc."
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							rows={2}
						/>
					</div>
				</div>
				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => setShowAcceptDialog(false)}
					>
						Cancel
					</Button>
					<Button onClick={handleAccept} disabled={!selectedDate || loading}>
						{loading ? "Confirming..." : "Confirm Visit"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>

			<SiteVisitRequestDialog
				open={showCounterDialog}
				onOpenChange={setShowCounterDialog}
				onSubmit={handleCounter}
				jobTitle="Counter-Propose Site Visit"
				jobLocation={`For ${request.subcontractor?.full_name ?? "subcontractor"}`}
				existingDates={[]}
				existingTimeSlots={undefined}
				initialNotes={request.builder_notes}
				title="Counter-Propose Site Visit"
				description="Suggest dates and times that work better for you. This will replace the current proposal."
				notesLabel="Notes for Subcontractor (optional)"
				notesPlaceholder="Share any access instructions or preferred timing..."
				submitLabel="Send Counter Proposal"
				loading={loading}
			/>

			{/* Reject Dialog */}
			<Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Decline Site Visit</DialogTitle>
						<DialogDescription>
							Are you sure you want to decline this site visit request?
						</DialogDescription>
					</DialogHeader>
					<div className="py-4">
						<div className="space-y-2">
							<Label htmlFor="reject-notes">Reason (optional)</Label>
							<Textarea
								id="reject-notes"
								placeholder="Let them know why their request was declined..."
								value={notes}
								onChange={(e) => setNotes(e.target.value)}
								rows={3}
							/>
						</div>
					</div>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setShowRejectDialog(false)}
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							onClick={handleReject}
							disabled={loading}
						>
							{loading ? "Declining..." : "Decline Request"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}

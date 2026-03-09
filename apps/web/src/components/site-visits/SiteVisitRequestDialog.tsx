import { format } from "date-fns";
import { Calendar as CalendarIcon, Clock, MapPin, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface DateTimeSlot {
	date: Date;
	startTime: string;
	endTime: string;
}

interface SiteVisitRequestDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSubmit: (
		dates: Date[],
		notes: string,
		timeSlots?: Record<string, string>,
	) => Promise<void>;
	jobTitle: string;
	jobLocation: string;
	existingDates?: Date[];
	existingTimeSlots?: Record<string, string> | null;
	initialNotes?: string | null;
	loading?: boolean;
	title?: string;
	description?: string;
	notesLabel?: string;
	notesPlaceholder?: string;
	submitLabel?: string;
}

// Generate time options from 6am to 6pm in 30-minute increments
const generateTimeOptions = () => {
	const times: { value: string; label: string }[] = [];
	for (let hour = 6; hour <= 18; hour++) {
		for (let minute = 0; minute < 60; minute += 30) {
			if (hour === 18 && minute > 0) break; // Stop at 6:00pm
			const hourStr = hour.toString().padStart(2, "0");
			const minStr = minute.toString().padStart(2, "0");
			const value = `${hourStr}:${minStr}`;
			const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
			const ampm = hour >= 12 ? "pm" : "am";
			const label = `${displayHour}:${minStr}${ampm}`;
			times.push({ value, label });
		}
	}
	return times;
};

const TIME_OPTIONS = generateTimeOptions();

const DEFAULT_START_TIME = "09:00";
const DEFAULT_END_TIME = "12:00";

function getInitialSlots(
	existingDates: Date[],
	existingTimeSlots?: Record<string, string> | null,
): DateTimeSlot[] {
	return existingDates
		.map((date) => {
			const slot = existingTimeSlots?.[format(date, "yyyy-MM-dd")];
			const [startTime = DEFAULT_START_TIME, endTime = DEFAULT_END_TIME] =
				slot?.split("-") ?? [];
			return {
				date,
				startTime,
				endTime,
			};
		})
		.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export default function SiteVisitRequestDialog({
	open,
	onOpenChange,
	onSubmit,
	jobTitle,
	jobLocation,
	existingDates = [],
	existingTimeSlots,
	initialNotes,
	loading = false,
	title = "Request Site Visit",
	description = "Select dates and preferred times you're available to inspect the site before submitting your bid.",
	notesLabel = "Notes for Builder (optional)",
	notesPlaceholder = "Any questions about site access...",
	submitLabel = "Request Visit",
}: SiteVisitRequestDialogProps) {
	const [selectedSlots, setSelectedSlots] = useState<DateTimeSlot[]>(() =>
		getInitialSlots(existingDates, existingTimeSlots),
	);
	const [notes, setNotes] = useState(initialNotes ?? "");
	const [calendarOpen, setCalendarOpen] = useState(false);
	const wasOpen = useRef(open);

	useEffect(() => {
		if (open && !wasOpen.current) {
			setSelectedSlots(getInitialSlots(existingDates, existingTimeSlots));
			setNotes(initialNotes ?? "");
		}
		wasOpen.current = open;
	}, [open, existingDates, existingTimeSlots, initialNotes]);

	const handleDateSelect = (date: Date | undefined) => {
		if (!date) return;
		// #region agent log
		fetch('http://127.0.0.1:7245/ingest/111bf7d5-1afd-40bb-9c6e-53ee92e52510',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'1af01a'},body:JSON.stringify({sessionId:'1af01a',location:'SiteVisitRequestDialog.tsx:handleDateSelect',message:'Calendar selected date',data:{localY:date.getFullYear(),localM:date.getMonth(),localD:date.getDate(),formatted:format(date,'yyyy-MM-dd'),tzOffsetMin:date.getTimezoneOffset()},timestamp:Date.now(),hypothesisId:'H4'})}).catch(()=>{});
		// #endregion

		const dateExists = selectedSlots.some(
			(slot) => slot.date.toDateString() === date.toDateString(),
		);

		if (dateExists) {
			setSelectedSlots(
				selectedSlots.filter(
					(slot) => slot.date.toDateString() !== date.toDateString(),
				),
			);
		} else if (selectedSlots.length < 5) {
			setSelectedSlots(
				[
					...selectedSlots,
					{
						date,
						startTime: DEFAULT_START_TIME,
						endTime: DEFAULT_END_TIME,
					},
				].sort(
					(a, b) => a.date.getTime() - b.date.getTime(),
				),
			);
		}
	};

	const updateStartTime = (dateString: string, startTime: string) => {
		setSelectedSlots(
			selectedSlots.map((slot) => {
				if (slot.date.toDateString() === dateString) {
					// If start time is after end time, adjust end time
					const newEndTime =
						startTime >= slot.endTime ? getNextTime(startTime) : slot.endTime;
					return { ...slot, startTime, endTime: newEndTime };
				}
				return slot;
			}),
		);
	};

	const updateEndTime = (dateString: string, endTime: string) => {
		setSelectedSlots(
			selectedSlots.map((slot) =>
				slot.date.toDateString() === dateString ? { ...slot, endTime } : slot,
			),
		);
	};

	const getNextTime = (time: string): string => {
		const index = TIME_OPTIONS.findIndex((t) => t.value === time);
		return index < TIME_OPTIONS.length - 1
			? TIME_OPTIONS[index + 1].value
			: time;
	};

	const getFilteredEndTimes = (startTime: string) => {
		const startIndex = TIME_OPTIONS.findIndex((t) => t.value === startTime);
		return TIME_OPTIONS.slice(startIndex + 1);
	};

	const removeSlot = (dateToRemove: Date) => {
		setSelectedSlots(
			selectedSlots.filter(
				(slot) => slot.date.toDateString() !== dateToRemove.toDateString(),
			),
		);
	};

	const formatTimeRange = (startTime: string, endTime: string): string => {
		const start =
			TIME_OPTIONS.find((t) => t.value === startTime)?.label || startTime;
		const end = TIME_OPTIONS.find((t) => t.value === endTime)?.label || endTime;
		return `${start} - ${end}`;
	};

	const handleSubmit = async () => {
		if (selectedSlots.length === 0) return;

		// Create a mapping of date strings (YYYY-MM-DD, local) to time ranges
		const timeSlots: Record<string, string> = {};
		selectedSlots.forEach((slot) => {
			timeSlots[format(slot.date, "yyyy-MM-dd")] =
				`${slot.startTime}-${slot.endTime}`;
		});

		await onSubmit(
			selectedSlots.map((s) => s.date),
			notes,
			timeSlots,
		);
		setSelectedSlots([]);
		setNotes("");
	};

	const handleOpenChange = (newOpen: boolean) => {
		if (!newOpen) {
			setSelectedSlots(getInitialSlots(existingDates, existingTimeSlots));
			setNotes(initialNotes ?? "");
		}
		onOpenChange(newOpen);
	};

	// Disable past dates
	const disabledDays = { before: new Date() };

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className="sm:max-w-[500px]">
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-4">
					<div className="rounded-lg bg-secondary/50 p-3">
						<p className="font-medium text-sm">{jobTitle}</p>
						<p className="mt-1 flex items-center gap-1 text-muted-foreground text-sm">
							<MapPin className="h-3 w-3" /> {jobLocation}
						</p>
					</div>

					<div className="space-y-2">
						<Label>Select Available Dates (up to 5)</Label>
						<Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
							<PopoverTrigger asChild>
								<Button
									variant="outline"
									className={cn(
										"w-full justify-start text-left font-normal",
										selectedSlots.length === 0 && "text-muted-foreground",
									)}
								>
									<CalendarIcon className="mr-2 h-4 w-4" />
									{selectedSlots.length === 0
										? "Pick dates from calendar"
										: `${selectedSlots.length} date${selectedSlots.length > 1 ? "s" : ""} selected`}
								</Button>
							</PopoverTrigger>
							<PopoverContent className="w-auto p-0" align="start">
								<Calendar
									mode="single"
									selected={undefined}
									onSelect={handleDateSelect}
									disabled={disabledDays}
									modifiers={{
										selected: selectedSlots.map((s) => s.date),
									}}
									modifiersStyles={{
										selected: {
											backgroundColor: "hsl(var(--primary))",
											color: "hsl(var(--primary-foreground))",
										},
									}}
									initialFocus
									className="pointer-events-auto"
								/>
							</PopoverContent>
						</Popover>
					</div>

					{selectedSlots.length > 0 && (
						<div className="space-y-2">
							<Label className="flex items-center gap-2">
								<Clock className="h-4 w-4" />
								Select Available Hours
							</Label>
							<div className="space-y-3">
								{selectedSlots.map((slot) => (
									<div
										key={slot.date.toISOString()}
										className="space-y-2 rounded-lg bg-secondary/30 p-3"
									>
										<div className="flex items-center justify-between">
											<Badge variant="secondary">
												{format(slot.date, "EEE, MMM d")}
											</Badge>
											<button
												type="button"
												onClick={() => removeSlot(slot.date)}
												className="p-1 hover:text-destructive"
											>
												<X className="h-4 w-4" />
											</button>
										</div>
										<div className="flex items-center gap-2">
											<Select
												value={slot.startTime}
												onValueChange={(value) =>
													updateStartTime(slot.date.toDateString(), value)
												}
											>
												<SelectTrigger className="h-8 flex-1 text-sm">
													<SelectValue placeholder="Start" />
												</SelectTrigger>
												<SelectContent>
													{TIME_OPTIONS.slice(0, -1).map((time) => (
														<SelectItem key={time.value} value={time.value}>
															{time.label}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<span className="text-muted-foreground text-sm">to</span>
											<Select
												value={slot.endTime}
												onValueChange={(value) =>
													updateEndTime(slot.date.toDateString(), value)
												}
											>
												<SelectTrigger className="h-8 flex-1 text-sm">
													<SelectValue placeholder="End" />
												</SelectTrigger>
												<SelectContent>
													{getFilteredEndTimes(slot.startTime).map((time) => (
														<SelectItem key={time.value} value={time.value}>
															{time.label}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										</div>
										<p className="text-muted-foreground text-xs">
											{formatTimeRange(slot.startTime, slot.endTime)}
										</p>
									</div>
								))}
							</div>
						</div>
					)}

					<div className="space-y-2">
						<Label htmlFor="visit-notes">{notesLabel}</Label>
						<Textarea
							id="visit-notes"
							placeholder={notesPlaceholder}
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							rows={3}
						/>
					</div>
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={() => handleOpenChange(false)}>
						Cancel
					</Button>
					<Button
						onClick={handleSubmit}
						disabled={selectedSlots.length === 0 || loading}
					>
						{loading ? "Submitting..." : submitLabel}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

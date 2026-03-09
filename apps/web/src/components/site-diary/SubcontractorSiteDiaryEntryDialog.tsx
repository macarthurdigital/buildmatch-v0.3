"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import {
	Calendar as CalendarIcon,
	Camera,
	Cloud,
	CloudRain,
	Clock,
	Plus,
	Snowflake,
	Trash2,
	Upload,
	User,
	Wind,
	X,
	Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import SiteDiaryNoteTemplates from "@/components/calendar/SiteDiaryNoteTemplates";
import { useAuth } from "@/hooks/useAuth";
import {
	useAddSubcontractorSiteDiaryAttendee,
	useCreateSubcontractorSiteDiaryEntry,
	useDeleteSubcontractorSiteDiaryAttendee,
	useUpdateSubcontractorSiteDiaryAttendee,
	useUpdateSubcontractorSiteDiaryEntry,
} from "@/hooks/useSubcontractorSiteDiary";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";
import { cn } from "@/lib/utils";
import type { SubSiteDiaryAttendee, SubSiteDiaryEntry } from "@/lib/types";

const weatherOptions = [
	{ value: "sunny", label: "Sunny", icon: Sun },
	{ value: "cloudy", label: "Cloudy", icon: Cloud },
	{ value: "rainy", label: "Rainy", icon: CloudRain },
	{ value: "windy", label: "Windy", icon: Wind },
	{ value: "snowy", label: "Snowy", icon: Snowflake },
];

const TIME_OPTIONS = Array.from({ length: (22 - 5 + 1) * 4 }, (_, index) => {
	const totalMinutes = 5 * 60 + index * 15;
	const hour = Math.floor(totalMinutes / 60);
	const minute = totalMinutes % 60;
	const value = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
	const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
	return {
		value,
		label: `${displayHour}:${String(minute).padStart(2, "0")}${hour >= 12 ? "pm" : "am"}`,
	};
});

interface TimeSelectProps {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
	filterAfter?: string;
	className?: string;
}

function TimeSelect({
	value,
	onChange,
	placeholder,
	filterAfter,
	className,
}: TimeSelectProps) {
	const options = filterAfter
		? TIME_OPTIONS.filter((option) => option.value > filterAfter)
		: TIME_OPTIONS;

	return (
		<Select value={value} onValueChange={onChange}>
			<SelectTrigger className={className}>
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			<SelectContent>
				{options.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

interface SubcontractorSiteDiaryEntryDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	jobId: string;
	jobTitle: string;
	ownerSubcontractorId?: string;
	entry?: SubSiteDiaryEntry | null;
	initialDate?: Date;
}

export function SubcontractorSiteDiaryEntryDialog({
	open,
	onOpenChange,
	jobId,
	jobTitle,
	ownerSubcontractorId,
	entry,
	initialDate,
}: SubcontractorSiteDiaryEntryDialogProps) {
	const { profile } = useAuth();
	const [workingEntry, setWorkingEntry] = useState<SubSiteDiaryEntry | null>(
		entry ?? null,
	);
	const createEntry = useCreateSubcontractorSiteDiaryEntry(jobId, ownerSubcontractorId);
	const updateEntry = useUpdateSubcontractorSiteDiaryEntry(
		jobId,
		workingEntry?.id ?? "",
	);
	const addAttendee = useAddSubcontractorSiteDiaryAttendee(jobId);
	const updateAttendee = useUpdateSubcontractorSiteDiaryAttendee(jobId);
	const deleteAttendee = useDeleteSubcontractorSiteDiaryAttendee(jobId);
	const [calendarOpen, setCalendarOpen] = useState(false);
	const [entryDate, setEntryDate] = useState<Date>(initialDate ?? new Date());
	const [notes, setNotes] = useState("");
	const [weatherConditions, setWeatherConditions] = useState<string | null>(null);
	const [photos, setPhotos] = useState<string[]>([]);
	const [showAttendeeForm, setShowAttendeeForm] = useState(false);
	const [attendeeName, setAttendeeName] = useState("");
	const [attendeeCompany, setAttendeeCompany] = useState("");
	const [attendeeTrade, setAttendeeTrade] = useState("");
	const [attendeeNotes, setAttendeeNotes] = useState("");
	const [attendeeArrival, setAttendeeArrival] = useState("");
	const [attendeeDeparture, setAttendeeDeparture] = useState("");
	const [uploadingPhotos, setUploadingPhotos] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (!open) return;
		setWorkingEntry(entry ?? null);
		setEntryDate(
			entry?.entry_date
				? new Date(`${entry.entry_date}T00:00:00`)
				: initialDate ?? new Date(),
		);
		setNotes(entry?.notes ?? "");
		setWeatherConditions(entry?.weather_conditions ?? null);
		setPhotos(entry?.photos ?? []);
		setShowAttendeeForm(false);
		setAttendeeName("");
		setAttendeeCompany("");
		setAttendeeTrade("");
		setAttendeeNotes("");
		setAttendeeArrival("");
		setAttendeeDeparture("");
	}, [open, entry, initialDate]);

	const attendees = workingEntry?.attendees ?? [];
	const saving = createEntry.isPending || updateEntry.isPending;
	const isEditing = !!workingEntry;
	const formattedDate = useMemo(
		() => format(entryDate, "yyyy-MM-dd"),
		[entryDate],
	);

	async function ensureEntryId() {
		if (workingEntry?.id) return workingEntry.id;
		const created = await createEntry.mutateAsync({
			entry_date: formattedDate,
			notes: notes.trim() || null,
			weather_conditions: weatherConditions,
			photos,
		});
		setWorkingEntry(created);
		return created.id;
	}

	async function handleSave() {
		if (isEditing && workingEntry?.id) {
			const updated = await updateEntry.mutateAsync({
				entry_date: formattedDate,
				notes: notes.trim() || null,
				weather_conditions: weatherConditions,
				photos,
			});
			setWorkingEntry((current) => ({
				...(current ?? updated),
				...updated,
				attendees: current?.attendees ?? updated.attendees ?? [],
			}));
		} else {
			const created = await createEntry.mutateAsync({
				entry_date: formattedDate,
				notes: notes.trim() || null,
				weather_conditions: weatherConditions,
				photos,
			});
			setWorkingEntry(created);
		}
		onOpenChange(false);
	}

	async function handlePhotoUpload(
		event: React.ChangeEvent<HTMLInputElement>,
	) {
		const files = event.target.files;
		if (!files?.length || !profile?.id) return;

		setUploadingPhotos(true);
		const uploadedUrls: string[] = [];
		try {
			for (const file of Array.from(files)) {
				const validation = validateFile(file, "images");
				if (!validation.valid) continue;
				const ext = file.name.split(".").pop() || "jpg";
				const safeName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
				const path = `subcontractor/${jobId}/${formattedDate}/${safeName}`;
				const { error } = await supabase.storage
					.from("site-diary-photos")
					.upload(path, file, { upsert: false });
				if (error) throw error;
				const { data } = supabase.storage
					.from("site-diary-photos")
					.getPublicUrl(path);
				uploadedUrls.push(data.publicUrl);
			}
			if (uploadedUrls.length > 0) {
				setPhotos((current) => [...current, ...uploadedUrls]);
			}
		} finally {
			setUploadingPhotos(false);
			if (fileInputRef.current) fileInputRef.current.value = "";
		}
	}

	async function handleRemovePhoto(photoUrl: string) {
		const [, path] = photoUrl.split("/site-diary-photos/");
		if (path) {
			await supabase.storage.from("site-diary-photos").remove([path]);
		}
		setPhotos((current) => current.filter((photo) => photo !== photoUrl));
	}

	async function handleAddAttendee() {
		if (!attendeeName.trim()) return;
		const entryId = await ensureEntryId();
		const attendee = await addAttendee.mutateAsync({
			entryId,
			data: {
				name: attendeeName.trim(),
				company: attendeeCompany.trim() || null,
				trade: attendeeTrade.trim() || null,
				notes: attendeeNotes.trim() || null,
				arrival_time: attendeeArrival || null,
				departure_time: attendeeDeparture || null,
			},
		});
		setWorkingEntry((current) =>
			current
				? {
						...current,
						attendees: [...(current.attendees ?? []), attendee],
					}
				: current,
		);
		setShowAttendeeForm(false);
		setAttendeeName("");
		setAttendeeCompany("");
		setAttendeeTrade("");
		setAttendeeNotes("");
		setAttendeeArrival("");
		setAttendeeDeparture("");
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[720px]">
				<DialogHeader>
					<DialogTitle>
						{isEditing ? "Edit site diary entry" : "New site diary entry"}
					</DialogTitle>
					<p className="text-muted-foreground text-sm">{jobTitle}</p>
				</DialogHeader>

				<div className="space-y-6 py-2">
					<div className="space-y-2">
						<Label>Date</Label>
						<Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
							<PopoverTrigger asChild>
								<Button
									variant="outline"
									className={cn(
										"w-full justify-start text-left font-normal",
										!entryDate && "text-muted-foreground",
									)}
								>
									<CalendarIcon className="mr-2 h-4 w-4" />
									{format(entryDate, "EEE, MMM d, yyyy")}
								</Button>
							</PopoverTrigger>
							<PopoverContent align="start" className="w-auto p-0">
								<Calendar
									mode="single"
									selected={entryDate}
									onSelect={(date) => {
										if (date) setEntryDate(date);
										setCalendarOpen(false);
									}}
									initialFocus
								/>
							</PopoverContent>
						</Popover>
					</div>

					<div className="space-y-2">
						<Label>Weather</Label>
						<div className="flex flex-wrap gap-2">
							{weatherOptions.map((option) => {
								const Icon = option.icon;
								const selected = weatherConditions === option.value;
								return (
									<Button
										key={option.value}
										type="button"
										variant={selected ? "default" : "outline"}
										size="sm"
										className="gap-1"
										onClick={() =>
											setWeatherConditions(selected ? null : option.value)
										}
									>
										<Icon className="h-4 w-4" />
										{option.label}
									</Button>
								);
							})}
						</div>
					</div>

					<div className="space-y-2">
						<div className="flex items-center justify-between">
							<Label htmlFor="sub-site-diary-notes">Notes</Label>
							<SiteDiaryNoteTemplates
								type="subcontractor"
								currentNotes={notes}
								onApplyTemplate={setNotes}
							/>
						</div>
						<Textarea
							id="sub-site-diary-notes"
							rows={6}
							value={notes}
							onChange={(event) => setNotes(event.target.value)}
							placeholder="Record work completed, materials used, issues, delays, and next steps."
						/>
					</div>

					<div className="space-y-3">
						<div className="flex items-center justify-between">
							<Label className="flex items-center gap-2">
								<Camera className="h-4 w-4" />
								Photos
							</Label>
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={uploadingPhotos}
								onClick={() => fileInputRef.current?.click()}
							>
								{uploadingPhotos ? "Uploading..." : (
									<>
										<Upload className="mr-1 h-4 w-4" />
										Add Photos
									</>
								)}
							</Button>
							<input
								ref={fileInputRef}
								type="file"
								accept="image/*"
								multiple
								className="hidden"
								onChange={handlePhotoUpload}
							/>
						</div>

						{photos.length > 0 ? (
							<div className="grid grid-cols-3 gap-2">
								{photos.map((photo) => (
									<div
										key={photo}
										className="group relative aspect-square overflow-hidden rounded-lg border"
									>
										<img
											src={photo}
											alt="Site diary"
											className="h-full w-full object-cover"
										/>
										<button
											type="button"
											onClick={() => void handleRemovePhoto(photo)}
											className="absolute right-1 top-1 rounded-full bg-destructive p-1 text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
										>
											<X className="h-3 w-3" />
										</button>
									</div>
								))}
							</div>
						) : (
							<div className="rounded-lg border border-dashed p-6 text-center text-muted-foreground text-sm">
								No photos added yet.
							</div>
						)}
					</div>

					<div className="space-y-3">
						<div className="flex items-center justify-between">
							<Label>Who&apos;s On Site</Label>
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={() => setShowAttendeeForm((current) => !current)}
							>
								<Plus className="mr-1 h-4 w-4" />
								Add Person
							</Button>
						</div>

						{attendees.length > 0 && (
							<div className="space-y-2">
								{attendees.map((attendee: SubSiteDiaryAttendee) => (
									<Card key={attendee.id}>
										<CardContent className="space-y-3 p-4">
											<div className="flex items-start justify-between gap-3">
												<div className="min-w-0">
													<p className="font-medium text-sm">
														{attendee.subcontractor?.full_name || attendee.name}
													</p>
													<p className="text-muted-foreground text-xs">
														{attendee.subcontractor?.company_name ||
															attendee.company ||
															"No company"}
														{attendee.trade ? ` • ${attendee.trade}` : ""}
													</p>
													{attendee.notes && (
														<p className="mt-1 text-muted-foreground text-xs">
															{attendee.notes}
														</p>
													)}
												</div>
												<Button
													type="button"
													variant="ghost"
													size="icon"
													className="h-8 w-8 text-muted-foreground hover:text-destructive"
												onClick={() => {
													void deleteAttendee
														.mutateAsync(attendee.id)
														.then(() => {
															setWorkingEntry((current) =>
																current
																	? {
																			...current,
																			attendees: (current.attendees ?? []).filter(
																				(item) => item.id !== attendee.id,
																			),
																	  }
																	: current,
															);
														});
												}}
												>
													<Trash2 className="h-4 w-4" />
												</Button>
											</div>
											<div className="flex items-center gap-2">
												<Clock className="h-3.5 w-3.5 text-muted-foreground" />
												<TimeSelect
													value={attendee.arrival_time?.slice(0, 5) ?? ""}
													onChange={(value) => {
														void updateAttendee
															.mutateAsync({
																attendeeId: attendee.id,
																data: { arrival_time: value || null },
															})
															.then((updatedAttendee) => {
																setWorkingEntry((current) =>
																	current
																		? {
																				...current,
																				attendees: (current.attendees ?? []).map((item) =>
																					item.id === updatedAttendee.id
																						? updatedAttendee
																						: item,
																				),
																		  }
																		: current,
																);
															});
													}}
													placeholder="Arrive"
													className="h-8 w-[110px]"
												/>
												<span className="text-muted-foreground text-xs">to</span>
												<TimeSelect
													value={attendee.departure_time?.slice(0, 5) ?? ""}
													onChange={(value) => {
														void updateAttendee
															.mutateAsync({
																attendeeId: attendee.id,
																data: { departure_time: value || null },
															})
															.then((updatedAttendee) => {
																setWorkingEntry((current) =>
																	current
																		? {
																				...current,
																				attendees: (current.attendees ?? []).map((item) =>
																					item.id === updatedAttendee.id
																						? updatedAttendee
																						: item,
																				),
																		  }
																		: current,
																);
															});
													}}
													placeholder="Depart"
													filterAfter={attendee.arrival_time?.slice(0, 5)}
													className="h-8 w-[110px]"
												/>
											</div>
										</CardContent>
									</Card>
								))}
							</div>
						)}

						{showAttendeeForm && (
							<Card>
								<CardContent className="space-y-3 p-4">
									<div className="grid gap-3 sm:grid-cols-2">
										<div className="space-y-1.5">
											<Label htmlFor="attendee-name">Name</Label>
											<Input
												id="attendee-name"
												value={attendeeName}
												onChange={(event) =>
													setAttendeeName(event.target.value)
												}
												placeholder="Person on site"
											/>
										</div>
										<div className="space-y-1.5">
											<Label htmlFor="attendee-company">Company</Label>
											<Input
												id="attendee-company"
												value={attendeeCompany}
												onChange={(event) =>
													setAttendeeCompany(event.target.value)
												}
												placeholder="Company"
											/>
										</div>
									</div>

									<div className="space-y-1.5">
										<Label htmlFor="attendee-trade">Trade / Role</Label>
										<Input
											id="attendee-trade"
											value={attendeeTrade}
											onChange={(event) => setAttendeeTrade(event.target.value)}
											placeholder="e.g. Foreman, Labourer, Electrician"
										/>
									</div>

									<div className="grid gap-3 sm:grid-cols-2">
										<div className="space-y-1.5">
											<Label>Arrival</Label>
											<TimeSelect
												value={attendeeArrival}
												onChange={setAttendeeArrival}
												placeholder="Select time"
											/>
										</div>
										<div className="space-y-1.5">
											<Label>Departure</Label>
											<TimeSelect
												value={attendeeDeparture}
												onChange={setAttendeeDeparture}
												placeholder="Select time"
												filterAfter={attendeeArrival}
											/>
										</div>
									</div>

									<div className="space-y-1.5">
										<Label htmlFor="attendee-notes">Notes</Label>
										<Textarea
											id="attendee-notes"
											rows={2}
											value={attendeeNotes}
											onChange={(event) =>
												setAttendeeNotes(event.target.value)
											}
											placeholder="Optional notes"
										/>
									</div>

									<div className="flex gap-2">
										<Button
											type="button"
											variant="outline"
											onClick={() => setShowAttendeeForm(false)}
										>
											Cancel
										</Button>
										<Button
											type="button"
											disabled={!attendeeName.trim()}
											onClick={() => void handleAddAttendee()}
										>
											<User className="mr-2 h-4 w-4" />
											Add attendee
										</Button>
									</div>
								</CardContent>
							</Card>
						)}
					</div>
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button onClick={() => void handleSave()} disabled={saving}>
						{saving ? "Saving..." : isEditing ? "Save changes" : "Create entry"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

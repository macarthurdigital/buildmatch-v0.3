"use client";
import { format } from "date-fns";
import {
	Building2,
	Clock,
	Cloud,
	CloudRain,
	Plus,
	Snowflake,
	Sun,
	Trash2,
	User,
	Wind,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import type { SiteDiaryAttendee, SiteDiaryEntry } from "@/hooks/useCalendar";
import { useSiteDiary } from "@/hooks/useSiteDiary";
import { supabase } from "@/integrations/supabase/client";
import { syncPhotosToProject } from "@/lib/projectPhotoSync";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import SiteDiaryNoteTemplates from "./SiteDiaryNoteTemplates";
import SiteDiaryPhotoUploader from "./SiteDiaryPhotoUploader";

// Generate time options from 5am to 10pm in 15-minute increments
const generateTimeOptions = () => {
	const times: { value: string; label: string }[] = [];
	for (let hour = 5; hour <= 22; hour++) {
		for (let minute = 0; minute < 60; minute += 15) {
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

interface TimeSelectProps {
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	className?: string;
	filterAfter?: string;
}

function TimeSelect({
	value,
	onChange,
	placeholder = "Select time",
	className,
	filterAfter,
}: TimeSelectProps) {
	const options = filterAfter
		? TIME_OPTIONS.filter((t) => t.value > filterAfter)
		: TIME_OPTIONS;

	return (
		<Select value={value} onValueChange={onChange}>
			<SelectTrigger className={className}>
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			<SelectContent>
				<ScrollArea className="h-[200px]">
					{options.map((time) => (
						<SelectItem key={time.value} value={time.value}>
							{time.label}
						</SelectItem>
					))}
				</ScrollArea>
			</SelectContent>
		</Select>
	);
}

interface SiteDiaryDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	date: Date;
	onSaved?: () => void;
	defaultProjectId?: string;
}

interface ProjectOption {
	id: string;
	name: string;
	address: string;
}

interface SubcontractorOption {
	id: string;
	full_name: string;
	company_name: string | null;
	job_title: string;
	trade_type: string;
}

interface PendingSubAttendee {
	sub: SubcontractorOption;
	arrivalTime: string;
	departureTime: string;
}

const weatherOptions = [
	{ value: "sunny", label: "Sunny", icon: Sun },
	{ value: "cloudy", label: "Cloudy", icon: Cloud },
	{ value: "rainy", label: "Rainy", icon: CloudRain },
	{ value: "windy", label: "Windy", icon: Wind },
	{ value: "snowy", label: "Snowy", icon: Snowflake },
];

export default function SiteDiaryDialog({
	open,
	onOpenChange,
	date,
	onSaved,
	defaultProjectId,
}: SiteDiaryDialogProps) {
	const { profile } = useAuth();
	const {
		loading,
		createDiaryEntry,
		updateDiaryEntry,
		addAttendee,
		updateAttendee,
		removeAttendee,
		getEntryForDate,
		getProjectSubcontractors,
	} = useSiteDiary();

	const [projects, setProjects] = useState<ProjectOption[]>([]);
	const [selectedProjectId, setSelectedProjectId] = useState<string>(
		defaultProjectId || "",
	);
	const [entry, setEntry] = useState<SiteDiaryEntry | null>(null);
	const [weatherConditions, setWeatherConditions] = useState("");
	const [notes, setNotes] = useState("");
	const [photos, setPhotos] = useState<string[]>([]);
	const [projectSubcontractors, setProjectSubcontractors] = useState<
		SubcontractorOption[]
	>([]);
	const [attendees, setAttendees] = useState<SiteDiaryAttendee[]>([]);

	// Custom attendee form
	const [showCustomForm, setShowCustomForm] = useState(false);
	const [customName, setCustomName] = useState("");
	const [customCompany, setCustomCompany] = useState("");
	const [customTrade, setCustomTrade] = useState("");
	const [customNotes, setCustomNotes] = useState("");
	const [customArrival, setCustomArrival] = useState("");
	const [customDeparture, setCustomDeparture] = useState("");

	// Pending sub attendee (for adding assigned sub with times)
	const [pendingSubAttendee, setPendingSubAttendee] =
		useState<PendingSubAttendee | null>(null);

	const dateStr = format(date, "yyyy-MM-dd");

	// Sync defaultProjectId when it changes (e.g. user switches project tab)
	useEffect(() => {
		if (defaultProjectId) {
			setSelectedProjectId(defaultProjectId);
		}
	}, [defaultProjectId]);

	// Fetch builder's projects
	useEffect(() => {
		if (!profile?.id || !open) return;

		const fetchProjects = async () => {
			const { data } = await supabase
				.from("builder_projects")
				.select("id, name, address")
				.eq("builder_id", profile.id)
				.eq("status", "active")
				.order("name");

			setProjects(data || []);
			// Only auto-select if no default was given and there's only one project
			if (!defaultProjectId && data?.length === 1) {
				setSelectedProjectId(data[0].id);
			}
		};

		fetchProjects();
	}, [profile?.id, open]);

	// Fetch existing entry and project subcontractors when project is selected
	useEffect(() => {
		if (!selectedProjectId || !open) return;

		const loadData = async () => {
			// Get existing entry
			const existingEntry = await getEntryForDate(selectedProjectId, dateStr);
			setEntry(existingEntry);
			setWeatherConditions(existingEntry?.weather_conditions || "");
			setNotes(existingEntry?.notes || "");
			setPhotos((existingEntry as any)?.photos || []);
			setAttendees(existingEntry?.attendees || []);

			// Get project subcontractors
			const subs = await getProjectSubcontractors(selectedProjectId);
			setProjectSubcontractors(subs);
		};

		loadData();
	}, [
		selectedProjectId,
		dateStr,
		open,
		getEntryForDate,
		getProjectSubcontractors,
	]);

	const handleSaveEntry = async () => {
		if (!selectedProjectId) return;

		if (entry) {
			// Update existing entry
			await updateDiaryEntry(entry.id, {
				weather_conditions: weatherConditions || undefined,
				notes: notes || undefined,
				photos: photos,
			});
		} else {
			// Create new entry
			const newEntry = await createDiaryEntry({
				project_id: selectedProjectId,
				entry_date: dateStr,
				weather_conditions: weatherConditions || undefined,
				notes: notes || undefined,
				photos: photos,
			});
			if (newEntry) {
				setEntry(newEntry as SiteDiaryEntry);
			}
		}

		// Always call onSaved to refresh the calendar
		onSaved?.();
	};

	const handlePhotosChange = async (newPhotos: string[]) => {
		setPhotos(newPhotos);
		// Sync new photos to the project's Photos tab
		const addedPhotos = newPhotos.filter((p) => !photos.includes(p));
		if (addedPhotos.length > 0 && selectedProjectId) {
			syncPhotosToProject(selectedProjectId, addedPhotos);
		}
		// If entry exists, save photos immediately
		if (entry) {
			await updateDiaryEntry(entry.id, { photos: newPhotos });
		}
	};

	const handleStartAddSubcontractor = (sub: SubcontractorOption) => {
		setPendingSubAttendee({
			sub,
			arrivalTime: "",
			departureTime: "",
		});
	};

	const handleConfirmAddSubcontractor = async () => {
		if (!pendingSubAttendee) return;

		const { sub, arrivalTime, departureTime } = pendingSubAttendee;

		if (!entry) {
			// Create entry first
			const newEntry = await createDiaryEntry({
				project_id: selectedProjectId,
				entry_date: dateStr,
				weather_conditions: weatherConditions || undefined,
				notes: notes || undefined,
			});
			if (!newEntry) return;
			setEntry(newEntry as SiteDiaryEntry);

			const attendee = await addAttendee(newEntry.id, {
				subcontractor_id: sub.id,
				arrival_time: arrivalTime || undefined,
				departure_time: departureTime || undefined,
			});
			if (attendee) {
				setAttendees((prev) => [
					...prev,
					{
						...attendee,
						subcontractor: {
							full_name: sub.full_name,
							company_name: sub.company_name,
						},
					} as SiteDiaryAttendee,
				]);
			}
		} else {
			const attendee = await addAttendee(entry.id, {
				subcontractor_id: sub.id,
				arrival_time: arrivalTime || undefined,
				departure_time: departureTime || undefined,
			});
			if (attendee) {
				setAttendees((prev) => [
					...prev,
					{
						...attendee,
						subcontractor: {
							full_name: sub.full_name,
							company_name: sub.company_name,
						},
					} as SiteDiaryAttendee,
				]);
			}
		}
		setPendingSubAttendee(null);
		onSaved?.();
	};

	const handleUpdateAttendeeTime = async (
		attendeeId: string,
		field: "arrival_time" | "departure_time",
		value: string,
	) => {
		const success = await updateAttendee(attendeeId, {
			[field]: value || null,
		});
		if (success) {
			setAttendees((prev) =>
				prev.map((a) =>
					a.id === attendeeId ? { ...a, [field]: value || null } : a,
				),
			);
		}
	};

	const handleAddCustomAttendee = async () => {
		if (!customName.trim()) return;

		let entryId = entry?.id;
		if (!entryId) {
			// Create entry first
			const newEntry = await createDiaryEntry({
				project_id: selectedProjectId,
				entry_date: dateStr,
				weather_conditions: weatherConditions || undefined,
				notes: notes || undefined,
			});
			if (!newEntry) return;
			setEntry(newEntry as SiteDiaryEntry);
			entryId = newEntry.id;
		}

		const attendee = await addAttendee(entryId, {
			name: customName.trim(),
			company: customCompany.trim() || undefined,
			trade: customTrade.trim() || undefined,
			notes: customNotes.trim() || undefined,
			arrival_time: customArrival || undefined,
			departure_time: customDeparture || undefined,
		});

		if (attendee) {
			setAttendees((prev) => [...prev, attendee as SiteDiaryAttendee]);
			setShowCustomForm(false);
			resetCustomForm();
		}
		onSaved?.();
	};

	const handleRemoveAttendee = async (attendeeId: string) => {
		const success = await removeAttendee(attendeeId);
		if (success) {
			setAttendees((prev) => prev.filter((a) => a.id !== attendeeId));
		}
		onSaved?.();
	};

	const resetCustomForm = () => {
		setCustomName("");
		setCustomCompany("");
		setCustomTrade("");
		setCustomNotes("");
		setCustomArrival("");
		setCustomDeparture("");
	};

	const isSubAlreadyAdded = (subId: string) => {
		return attendees.some((a) => a.subcontractor_id === subId);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
				<DialogHeader>
					<DialogTitle>Site Diary</DialogTitle>
					<DialogDescription>
						{format(date, "EEEE, MMMM d, yyyy")}
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-6 py-4">
					{/* Project Selection */}
					<div className="space-y-2">
						<Label>Project</Label>
						<Select
							value={selectedProjectId}
							onValueChange={setSelectedProjectId}
						>
							<SelectTrigger>
								<SelectValue placeholder="Select a project" />
							</SelectTrigger>
							<SelectContent>
								{projects.map((project) => (
									<SelectItem key={project.id} value={project.id}>
										{project.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					{selectedProjectId && (
						<>
							{/* Weather */}
							<div className="space-y-2">
								<Label>Weather Conditions</Label>
								<div className="flex flex-wrap gap-2">
									{weatherOptions.map((option) => {
										const Icon = option.icon;
										const isSelected = weatherConditions === option.value;
										return (
											<Button
												key={option.value}
												type="button"
												variant={isSelected ? "default" : "outline"}
												size="sm"
												onClick={() =>
													setWeatherConditions(isSelected ? "" : option.value)
												}
											>
												<Icon className="mr-1 h-4 w-4" />
												{option.label}
											</Button>
										);
									})}
								</div>
							</div>

							{/* Notes */}
							<div className="space-y-2">
								<div className="flex items-center justify-between">
									<Label htmlFor="diary-notes">Site Notes</Label>
									<SiteDiaryNoteTemplates
										type="builder"
										currentNotes={notes}
										onApplyTemplate={setNotes}
									/>
								</div>
								<Textarea
									id="diary-notes"
									value={notes}
									onChange={(e) => setNotes(e.target.value)}
									placeholder="Add notes about work completed, issues, delays, etc."
									rows={6}
								/>
							</div>

							{/* Site Photos */}
							<SiteDiaryPhotoUploader
								photos={photos}
								onPhotosChange={handlePhotosChange}
								projectId={selectedProjectId}
								entryDate={dateStr}
								disabled={loading}
							/>

							{/* Who's On Site */}
							<div className="space-y-3">
								<Label>Who's On Site</Label>

								{/* Current Attendees */}
								{attendees.length > 0 && (
									<div className="space-y-2">
										{attendees.map((attendee) => (
											<Card key={attendee.id}>
												<CardContent className="px-4 py-3">
													<div className="mb-2 flex items-center justify-between">
														<div className="flex items-center gap-3">
															<div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
																<User className="h-4 w-4" />
															</div>
															<div>
																<p className="font-medium text-sm">
																	{attendee.subcontractor?.full_name ||
																		attendee.name}
																</p>
																<p className="text-muted-foreground text-xs">
																	{attendee.subcontractor?.company_name ||
																		attendee.company}
																	{attendee.trade && ` • ${attendee.trade}`}
																</p>
															</div>
														</div>
														<Button
															variant="ghost"
															size="icon"
															className="h-8 w-8 text-muted-foreground hover:text-destructive"
															onClick={() => handleRemoveAttendee(attendee.id)}
														>
															<Trash2 className="h-4 w-4" />
														</Button>
													</div>
													<div className="ml-11 flex items-center gap-2">
														<Clock className="h-3 w-3 text-muted-foreground" />
														<TimeSelect
															value={
																attendee.arrival_time?.substring(0, 5) || ""
															}
															onChange={(val) =>
																handleUpdateAttendeeTime(
																	attendee.id,
																	"arrival_time",
																	val,
																)
															}
															placeholder="Arrive"
															className="h-7 w-[100px] text-xs"
														/>
														<span className="text-muted-foreground text-xs">
															to
														</span>
														<TimeSelect
															value={
																attendee.departure_time?.substring(0, 5) || ""
															}
															onChange={(val) =>
																handleUpdateAttendeeTime(
																	attendee.id,
																	"departure_time",
																	val,
																)
															}
															placeholder="Depart"
															className="h-7 w-[100px] text-xs"
															filterAfter={attendee.arrival_time?.substring(
																0,
																5,
															)}
														/>
													</div>
												</CardContent>
											</Card>
										))}
									</div>
								)}

								{/* Add Attendee Tabs */}
								<Tabs defaultValue="assigned" className="w-full">
									<TabsList className="grid w-full grid-cols-2">
										<TabsTrigger value="assigned">Assigned Subs</TabsTrigger>
										<TabsTrigger value="custom">Add Other</TabsTrigger>
									</TabsList>

									<TabsContent value="assigned" className="mt-3 space-y-2">
										{/* Pending sub attendee form */}
										{pendingSubAttendee && (
											<div className="space-y-3 rounded-lg border bg-muted/50 p-4">
												<div className="flex items-center gap-2">
													<User className="h-4 w-4" />
													<span className="font-medium text-sm">
														{pendingSubAttendee.sub.full_name}
													</span>
													<Badge variant="secondary" className="text-xs">
														{TRADE_TYPE_LABELS[
															pendingSubAttendee.sub
																.trade_type as keyof typeof TRADE_TYPE_LABELS
														] || pendingSubAttendee.sub.trade_type}
													</Badge>
												</div>
												<div className="grid grid-cols-2 gap-3">
													<div className="space-y-1">
														<Label className="text-xs">Arrival Time</Label>
														<TimeSelect
															value={pendingSubAttendee.arrivalTime}
															onChange={(val) =>
																setPendingSubAttendee((prev) =>
																	prev ? { ...prev, arrivalTime: val } : null,
																)
															}
															placeholder="Select time"
														/>
													</div>
													<div className="space-y-1">
														<Label className="text-xs">Departure Time</Label>
														<TimeSelect
															value={pendingSubAttendee.departureTime}
															onChange={(val) =>
																setPendingSubAttendee((prev) =>
																	prev ? { ...prev, departureTime: val } : null,
																)
															}
															placeholder="Select time"
															filterAfter={pendingSubAttendee.arrivalTime}
														/>
													</div>
												</div>
												<div className="flex gap-2">
													<Button
														variant="outline"
														size="sm"
														onClick={() => setPendingSubAttendee(null)}
													>
														Cancel
													</Button>
													<Button
														size="sm"
														onClick={handleConfirmAddSubcontractor}
														disabled={loading}
													>
														Add to Site Diary
													</Button>
												</div>
											</div>
										)}

										{!pendingSubAttendee && (
											<>
												{projectSubcontractors.length === 0 ? (
													<p className="py-4 text-center text-muted-foreground text-sm">
														No subcontractors assigned to jobs in this project
														yet.
													</p>
												) : (
													<div className="grid gap-2">
														{projectSubcontractors.map((sub) => {
															const alreadyAdded = isSubAlreadyAdded(sub.id);
															return (
																<div
																	key={sub.id}
																	className="flex items-center justify-between rounded-lg border p-3"
																>
																	<div>
																		<p className="font-medium text-sm">
																			{sub.full_name}
																		</p>
																		<p className="text-muted-foreground text-xs">
																			{sub.company_name &&
																				`${sub.company_name} • `}
																			{TRADE_TYPE_LABELS[
																				sub.trade_type as keyof typeof TRADE_TYPE_LABELS
																			] || sub.trade_type}
																		</p>
																	</div>
																	<Button
																		size="sm"
																		variant={
																			alreadyAdded ? "secondary" : "outline"
																		}
																		disabled={alreadyAdded || loading}
																		onClick={() =>
																			handleStartAddSubcontractor(sub)
																		}
																	>
																		{alreadyAdded ? "Added" : "Add"}
																	</Button>
																</div>
															);
														})}
													</div>
												)}
											</>
										)}
									</TabsContent>

									<TabsContent value="custom" className="mt-3 space-y-4">
										{!showCustomForm ? (
											<Button
												variant="outline"
												className="w-full"
												onClick={() => setShowCustomForm(true)}
											>
												<Plus className="mr-2 h-4 w-4" />
												Add Person
											</Button>
										) : (
											<div className="space-y-3 rounded-lg border p-4">
												<div className="grid grid-cols-2 gap-3">
													<div className="space-y-1">
														<Label htmlFor="custom-name">Name *</Label>
														<Input
															id="custom-name"
															value={customName}
															onChange={(e) => setCustomName(e.target.value)}
															placeholder="Person's name"
														/>
													</div>
													<div className="space-y-1">
														<Label htmlFor="custom-company">Company</Label>
														<Input
															id="custom-company"
															value={customCompany}
															onChange={(e) => setCustomCompany(e.target.value)}
															placeholder="Company name"
														/>
													</div>
												</div>
												<div className="space-y-1">
													<Label htmlFor="custom-trade">Trade/Role</Label>
													<Input
														id="custom-trade"
														value={customTrade}
														onChange={(e) => setCustomTrade(e.target.value)}
														placeholder="e.g., Electrician, Inspector"
													/>
												</div>
												<div className="grid grid-cols-2 gap-3">
													<div className="space-y-1">
														<Label htmlFor="custom-arrival">Arrival</Label>
														<TimeSelect
															value={customArrival}
															onChange={setCustomArrival}
															placeholder="Select time"
														/>
													</div>
													<div className="space-y-1">
														<Label htmlFor="custom-departure">Departure</Label>
														<TimeSelect
															value={customDeparture}
															onChange={setCustomDeparture}
															placeholder="Select time"
															filterAfter={customArrival}
														/>
													</div>
												</div>
												<div className="space-y-1">
													<Label htmlFor="custom-notes">Notes</Label>
													<Textarea
														id="custom-notes"
														value={customNotes}
														onChange={(e) => setCustomNotes(e.target.value)}
														placeholder="Any additional notes"
														rows={2}
													/>
												</div>
												<div className="flex gap-2">
													<Button
														variant="outline"
														size="sm"
														onClick={() => {
															setShowCustomForm(false);
															resetCustomForm();
														}}
													>
														Cancel
													</Button>
													<Button
														size="sm"
														onClick={handleAddCustomAttendee}
														disabled={!customName.trim() || loading}
													>
														Add Person
													</Button>
												</div>
											</div>
										)}
									</TabsContent>
								</Tabs>
							</div>
						</>
					)}
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Close
					</Button>
					{selectedProjectId && (
						<Button onClick={handleSaveEntry} disabled={loading}>
							{loading ? "Saving..." : entry ? "Update Entry" : "Save Entry"}
						</Button>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

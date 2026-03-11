"use client";
import { format } from "date-fns";
import {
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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { syncPhotosToProjectByJob } from "@/lib/projectPhotoSync";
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

function TimeSelect({
	value,
	onChange,
	placeholder = "Select time",
	className,
	filterAfter,
}: {
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	className?: string;
	filterAfter?: string;
}) {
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

interface SubSiteDiaryDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	date: Date;
	onSaved?: () => void;
}

interface JobOption {
	id: string;
	title: string;
	project_id: string | null;
}

interface Attendee {
	id: string;
	subcontractor_id?: string | null;
	name?: string | null;
	company?: string | null;
	trade?: string | null;
	notes?: string | null;
	arrival_time?: string | null;
	departure_time?: string | null;
}

interface DiaryEntry {
	id: string;
	weather_conditions: string | null;
	notes: string | null;
	photos: string[] | null;
}

const weatherOptions = [
	{ value: "sunny", label: "Sunny", icon: Sun },
	{ value: "cloudy", label: "Cloudy", icon: Cloud },
	{ value: "rainy", label: "Rainy", icon: CloudRain },
	{ value: "windy", label: "Windy", icon: Wind },
	{ value: "snowy", label: "Snowy", icon: Snowflake },
];

export default function SubSiteDiaryDialog({
	open,
	onOpenChange,
	date,
	onSaved,
}: SubSiteDiaryDialogProps) {
	const { profile } = useAuth();
	const { toast } = useToast();

	const [jobs, setJobs] = useState<JobOption[]>([]);
	const [selectedJobId, setSelectedJobId] = useState("");
	const [entry, setEntry] = useState<DiaryEntry | null>(null);
	const [weatherConditions, setWeatherConditions] = useState("");
	const [notes, setNotes] = useState("");
	const [photos, setPhotos] = useState<string[]>([]);
	const [attendees, setAttendees] = useState<Attendee[]>([]);
	const [loading, setLoading] = useState(false);

	// Custom attendee form
	const [showCustomForm, setShowCustomForm] = useState(false);
	const [customName, setCustomName] = useState("");
	const [customCompany, setCustomCompany] = useState("");
	const [customTrade, setCustomTrade] = useState("");
	const [customNotes, setCustomNotes] = useState("");
	const [customArrival, setCustomArrival] = useState("");
	const [customDeparture, setCustomDeparture] = useState("");

	const dateStr = format(date, "yyyy-MM-dd");

	// Fetch subcontractor's accepted jobs
	useEffect(() => {
		if (!profile?.id || !open) return;

		const fetchJobs = async () => {
			const { data: bids } = await supabase
				.from("bids")
				.select("job:jobs(id, title, project_id)")
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted");

			const assignedJobs = (bids || [])
				.filter((b) => b.job)
				.map((b) => ({
					id: b.job!.id,
					title: b.job!.title,
					project_id: b.job!.project_id,
				}));
			setJobs(assignedJobs);
			if (assignedJobs.length === 1) setSelectedJobId(assignedJobs[0].id);
		};

		fetchJobs();
	}, [profile?.id, open]);

	// Fetch existing entry + attendees when job is selected
	useEffect(() => {
		if (!selectedJobId || !open || !profile?.id) return;

		const loadData = async () => {
			// Get existing entry for this job + date
			const { data: existingEntry } = await supabase
				.from("sub_site_diary_entries")
				.select("id, weather_conditions, notes, photos")
				.eq("job_id", selectedJobId)
				.eq("entry_date", dateStr)
				.eq("subcontractor_id", profile.id)
				.maybeSingle();

			setEntry(existingEntry);
			setWeatherConditions(existingEntry?.weather_conditions || "");
			setNotes(existingEntry?.notes || "");
			setPhotos(existingEntry?.photos || []);

			// Fetch attendees if entry exists
			if (existingEntry) {
				const { data: atts } = await supabase
					.from("sub_site_diary_attendees")
					.select("*")
					.eq("diary_entry_id", existingEntry.id);
				setAttendees(atts || []);
			} else {
				setAttendees([]);
			}
		};

		loadData();
	}, [selectedJobId, dateStr, open, profile?.id]);

	const ensureEntry = async (): Promise<string | null> => {
		if (entry) return entry.id;
		if (!profile?.id || !selectedJobId) return null;

		const job = jobs.find((j) => j.id === selectedJobId);
		const { data, error } = await supabase
			.from("sub_site_diary_entries")
			.insert({
				subcontractor_id: profile.id,
				job_id: selectedJobId,
				project_id: job?.project_id || null,
				entry_date: dateStr,
				weather_conditions: weatherConditions || null,
				notes: notes || null,
				photos: photos.length > 0 ? photos : null,
			})
			.select("id, weather_conditions, notes, photos")
			.single();

		if (error) {
			if (error.code === "23505") {
				toast({
					title: "Entry already exists for this date",
					variant: "destructive",
				});
			} else {
				toast({
					title: "Error creating entry",
					description: error.message,
					variant: "destructive",
				});
			}
			return null;
		}

		setEntry(data);
		return data.id;
	};

	const handleSaveEntry = async () => {
		if (!selectedJobId) return;
		setLoading(true);

		try {
			if (entry) {
				const { error } = await supabase
					.from("sub_site_diary_entries")
					.update({
						weather_conditions: weatherConditions || null,
						notes: notes || null,
						photos: photos.length > 0 ? photos : null,
					})
					.eq("id", entry.id);
				if (error) throw error;
				toast({ title: "Site diary entry updated" });
			} else {
				const entryId = await ensureEntry();
				if (!entryId) return;
				toast({ title: "Site diary entry created" });
			}
			onSaved?.();
		} catch (error: any) {
			toast({
				title: "Error saving entry",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const handlePhotosChange = async (newPhotos: string[]) => {
		setPhotos(newPhotos);
		// Sync new photos to the builder's project Photos tab
		const addedPhotos = newPhotos.filter((p) => !photos.includes(p));
		if (addedPhotos.length > 0 && selectedJobId) {
			syncPhotosToProjectByJob(selectedJobId, addedPhotos);
		}
		if (entry) {
			await supabase
				.from("sub_site_diary_entries")
				.update({ photos: newPhotos.length > 0 ? newPhotos : null })
				.eq("id", entry.id);
		}
	};

	const handleAddCustomAttendee = async () => {
		if (!customName.trim()) return;
		setLoading(true);

		try {
			const entryId = await ensureEntry();
			if (!entryId) return;

			const { data: attendee, error } = await supabase
				.from("sub_site_diary_attendees")
				.insert({
					diary_entry_id: entryId,
					name: customName.trim(),
					company: customCompany.trim() || null,
					trade: customTrade.trim() || null,
					notes: customNotes.trim() || null,
					arrival_time: customArrival || null,
					departure_time: customDeparture || null,
				})
				.select()
				.single();

			if (error) throw error;

			setAttendees((prev) => [...prev, attendee]);
			setShowCustomForm(false);
			resetCustomForm();
			toast({ title: "Person added" });
			onSaved?.();
		} catch (error: any) {
			toast({
				title: "Error adding person",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const handleUpdateAttendeeTime = async (
		attendeeId: string,
		field: "arrival_time" | "departure_time",
		value: string,
	) => {
		const { error } = await supabase
			.from("sub_site_diary_attendees")
			.update({ [field]: value || null })
			.eq("id", attendeeId);

		if (!error) {
			setAttendees((prev) =>
				prev.map((a) =>
					a.id === attendeeId ? { ...a, [field]: value || null } : a,
				),
			);
		}
	};

	const handleRemoveAttendee = async (attendeeId: string) => {
		const { error } = await supabase
			.from("sub_site_diary_attendees")
			.delete()
			.eq("id", attendeeId);

		if (!error) {
			setAttendees((prev) => prev.filter((a) => a.id !== attendeeId));
			toast({ title: "Person removed" });
			onSaved?.();
		}
	};

	const resetCustomForm = () => {
		setCustomName("");
		setCustomCompany("");
		setCustomTrade("");
		setCustomNotes("");
		setCustomArrival("");
		setCustomDeparture("");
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
					{/* Job Selection */}
					<div className="space-y-2">
						<Label>Job / Project</Label>
						<Select value={selectedJobId} onValueChange={setSelectedJobId}>
							<SelectTrigger>
								<SelectValue placeholder="Select a job" />
							</SelectTrigger>
							<SelectContent>
								{jobs.map((job) => (
									<SelectItem key={job.id} value={job.id}>
										{job.title}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					{selectedJobId && (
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
									<Label htmlFor="sub-diary-notes">Site Notes</Label>
									<SiteDiaryNoteTemplates
										type="subcontractor"
										currentNotes={notes}
										onApplyTemplate={setNotes}
									/>
								</div>
								<Textarea
									id="sub-diary-notes"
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
								projectId={selectedJobId}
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
																	{attendee.name || "Unknown"}
																</p>
																<p className="text-muted-foreground text-xs">
																	{attendee.company}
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

								{/* Add Person */}
								{!showCustomForm ? (
									<Button
										variant="outline"
										className="w-full"
										onClick={() => setShowCustomForm(true)}
									>
										<Plus className="mr-2 h-4 w-4" />
										Add Person On Site
									</Button>
								) : (
									<div className="space-y-3 rounded-lg border p-4">
										<div className="grid grid-cols-2 gap-3">
											<div className="space-y-1">
												<Label htmlFor="sub-custom-name">Name *</Label>
												<Input
													id="sub-custom-name"
													value={customName}
													onChange={(e) => setCustomName(e.target.value)}
													placeholder="Person's name"
												/>
											</div>
											<div className="space-y-1">
												<Label htmlFor="sub-custom-company">Company</Label>
												<Input
													id="sub-custom-company"
													value={customCompany}
													onChange={(e) => setCustomCompany(e.target.value)}
													placeholder="Company name"
												/>
											</div>
										</div>
										<div className="space-y-1">
											<Label htmlFor="sub-custom-trade">Trade/Role</Label>
											<Input
												id="sub-custom-trade"
												value={customTrade}
												onChange={(e) => setCustomTrade(e.target.value)}
												placeholder="e.g., Electrician, Inspector"
											/>
										</div>
										<div className="grid grid-cols-2 gap-3">
											<div className="space-y-1">
												<Label>Arrival</Label>
												<TimeSelect
													value={customArrival}
													onChange={setCustomArrival}
													placeholder="Select time"
												/>
											</div>
											<div className="space-y-1">
												<Label>Departure</Label>
												<TimeSelect
													value={customDeparture}
													onChange={setCustomDeparture}
													placeholder="Select time"
													filterAfter={customArrival}
												/>
											</div>
										</div>
										<div className="space-y-1">
											<Label htmlFor="sub-custom-notes">Notes</Label>
											<Textarea
												id="sub-custom-notes"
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
							</div>
						</>
					)}
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Close
					</Button>
					{selectedJobId && (
						<Button onClick={handleSaveEntry} disabled={loading}>
							{loading ? "Saving..." : entry ? "Update Entry" : "Save Entry"}
						</Button>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

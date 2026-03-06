"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { format } from "date-fns";
import {
	BookOpen,
	Calendar,
	Camera,
	ChevronDown,
	Cloud,
	CloudRain,
	Pencil,
	Plus,
	Snowflake,
	Sun,
	Trash2,
	Upload,
	Wind,
	X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getSignedUrlForPath } from "@/hooks/useSignedUrlCached";
import { validateFile } from "@/lib/fileValidation";
import type { ExternalJobDiaryEntry } from "@/lib/types";
import {
	useCreateExternalDiaryEntry,
	useUpdateExternalDiaryEntry,
	useDeleteExternalDiaryEntry,
} from "@/hooks/useExternalJobs";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const BUCKET = "external-job-files";

const weatherOptions = [
	{ value: "sunny", label: "Sunny", icon: Sun },
	{ value: "cloudy", label: "Cloudy", icon: Cloud },
	{ value: "rainy", label: "Rainy", icon: CloudRain },
	{ value: "windy", label: "Windy", icon: Wind },
	{ value: "snowy", label: "Snowy", icon: Snowflake },
];

function getWeatherIcon(weather: string | null) {
	if (!weather) return <Cloud className="h-4 w-4" />;
	const opt = weatherOptions.find((w) => w.value === weather);
	if (opt) {
		const Icon = opt.icon;
		return <Icon className="h-4 w-4" />;
	}
	return <Cloud className="h-4 w-4" />;
}

interface ExternalSiteDiaryTabProps {
	jobId: string;
	diaryEntries: ExternalJobDiaryEntry[];
}

export function ExternalSiteDiaryTab({
	jobId,
	diaryEntries,
}: ExternalSiteDiaryTabProps) {
	const { profile } = useAuth();
	const queryClient = useQueryClient();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingEntry, setEditingEntry] = useState<ExternalJobDiaryEntry | null>(null);
	const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<ExternalJobDiaryEntry | null>(null);

	const [entryDate, setEntryDate] = useState<Date>(new Date());
	const [notes, setNotes] = useState("");
	const [weatherConditions, setWeatherConditions] = useState<string | null>(null);
	const [photoPaths, setPhotoPaths] = useState<string[]>([]);
	const [uploadingPhotos, setUploadingPhotos] = useState(false);
	const [calendarOpen, setCalendarOpen] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const getSignedUrl = useCallback(
		async (path: string): Promise<string> => {
			return getSignedUrlForPath(queryClient, BUCKET, path, 3600);
		},
		[queryClient],
	);

	const createEntry = useCreateExternalDiaryEntry(jobId, {
		onSuccess: () => {
			toast.success("Diary entry added");
			setDialogOpen(false);
			resetForm();
		},
		onError: (e) => toast.error(e.message),
	});
	const updateEntry = useUpdateExternalDiaryEntry(
		jobId,
		editingEntry?.id ?? "",
		{
			onSuccess: () => {
				toast.success("Diary entry updated");
				setEditingEntry(null);
				setDialogOpen(false);
				resetForm();
			},
			onError: (e) => toast.error(e.message),
		},
	);
	const deleteEntry = useDeleteExternalDiaryEntry(jobId, {
		onSuccess: () => {
			toast.success("Diary entry deleted");
			setDeleteTarget(null);
		},
		onError: (e) => toast.error(e.message),
	});

	const groupedEntries = useMemo(() => {
		const groups: Record<string, ExternalJobDiaryEntry[]> = {};
		for (const entry of diaryEntries) {
			const monthKey = format(
				new Date(entry.entry_date + "T00:00:00"),
				"MMMM yyyy",
			);
			if (!groups[monthKey]) groups[monthKey] = [];
			groups[monthKey].push(entry);
		}
		return groups;
	}, [diaryEntries]);

	useEffect(() => {
		const months = Object.keys(groupedEntries);
		if (months.length > 0 && !expandedMonth) {
			setExpandedMonth(months[0]);
		}
	}, [groupedEntries, expandedMonth]);

	function resetForm() {
		setEntryDate(new Date());
		setNotes("");
		setWeatherConditions(null);
		setPhotoPaths([]);
	}

	function openEdit(entry: ExternalJobDiaryEntry) {
		setEditingEntry(entry);
		setEntryDate(new Date(entry.entry_date + "T00:00:00"));
		setNotes(entry.notes ?? "");
		setWeatherConditions(entry.weather_conditions ?? null);
		setPhotoPaths(Array.isArray(entry.photos) ? [...entry.photos] : []);
		setDialogOpen(true);
	}

	async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
		const files = e.target.files;
		if (!files || files.length === 0 || !profile?.id) return;
		setUploadingPhotos(true);
		const newPaths: string[] = [];
		try {
			for (const file of Array.from(files)) {
				const result = validateFile(file, "images");
				if (!result.valid) {
					toast.error(result.error);
					continue;
				}
				const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
				const path = `${profile.id}/${jobId}/diary/${safeName}`;
				const { error } = await supabase.storage
					.from(BUCKET)
					.upload(path, file, { upsert: false });
				if (error) throw error;
				newPaths.push(path);
			}
			if (newPaths.length > 0) {
				setPhotoPaths((prev) => [...prev, ...newPaths]);
				toast.success(`${newPaths.length} photo(s) added`);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Upload failed");
		} finally {
			setUploadingPhotos(false);
			if (fileInputRef.current) fileInputRef.current.value = "";
		}
	}

	function removePhoto(path: string) {
		setPhotoPaths((prev) => prev.filter((p) => p !== path));
	}

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		const payload = {
			entry_date: format(entryDate, "yyyy-MM-dd"),
			notes: notes.trim() || undefined,
			weather_conditions: weatherConditions || undefined,
			photos: photoPaths.length > 0 ? photoPaths : undefined,
		};
		if (editingEntry) {
			updateEntry.mutate(payload);
		} else {
			createEntry.mutate(payload);
		}
	}

	return (
		<div className="space-y-6">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h3 className="font-semibold text-lg">Site Diary</h3>
					<p className="text-muted-foreground text-sm">
						Record daily notes, weather, and photos for this job
					</p>
				</div>
				<Button
					onClick={() => {
						setEditingEntry(null);
						resetForm();
						setDialogOpen(true);
					}}
				>
					<Plus className="mr-2 h-4 w-4" />
					New Entry
				</Button>
			</div>

			{diaryEntries.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<BookOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No Diary Entries</h3>
						<p className="mb-4 text-muted-foreground">
							Start recording daily activity for this external job
						</p>
						<Button
							variant="outline"
							onClick={() => {
								setEditingEntry(null);
								resetForm();
								setDialogOpen(true);
							}}
						>
							<Plus className="mr-2 h-4 w-4" />
							Create First Entry
						</Button>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-3">
					{Object.entries(groupedEntries).map(([month, monthEntries]) => (
						<Collapsible
							key={month}
							open={expandedMonth === month}
							onOpenChange={(open) =>
								setExpandedMonth(open ? month : null)
							}
						>
							<CollapsibleTrigger asChild>
								<Card className="cursor-pointer transition-shadow hover:shadow-md">
									<CardContent className="p-4">
										<div className="flex items-center justify-between">
											<div className="flex items-center gap-3">
												<Calendar className="h-5 w-5 text-primary" />
												<h4 className="font-semibold">{month}</h4>
												<Badge variant="secondary">
													{monthEntries.length} entr
													{monthEntries.length !== 1 ? "ies" : "y"}
												</Badge>
											</div>
											<ChevronDown
												className={cn(
													"h-5 w-5 text-muted-foreground transition-transform duration-200",
													expandedMonth === month && "rotate-180",
												)}
											/>
										</div>
									</CardContent>
								</Card>
							</CollapsibleTrigger>
							<CollapsibleContent className="ml-2 mt-2 space-y-2">
								{monthEntries.map((entry) => (
									<Card key={entry.id}>
										<CardContent className="p-4">
											<div className="flex items-start justify-between gap-4">
												<div className="min-w-0 flex-1">
													<div className="mb-2 flex flex-wrap items-center gap-3">
														<Calendar className="h-4 w-4 text-primary shrink-0" />
														<span className="font-semibold">
															{format(
																new Date(
																	entry.entry_date + "T00:00:00",
																),
																"EEEE, MMMM d, yyyy",
															)}
														</span>
														{entry.weather_conditions && (
															<Badge
																variant="secondary"
																className="gap-1"
															>
																{getWeatherIcon(
																	entry.weather_conditions,
																)}
																{entry.weather_conditions}
															</Badge>
														)}
													</div>
													{entry.notes && (
														<p className="line-clamp-2 whitespace-pre-wrap text-muted-foreground text-sm">
															{entry.notes}
														</p>
													)}
													{(entry.photos?.length ?? 0) > 0 && (
														<span className="mt-2 flex items-center gap-1 text-muted-foreground text-sm">
															<Camera className="h-4 w-4" />
															{entry.photos.length} photo(s)
														</span>
													)}
												</div>
												<div className="flex shrink-0 gap-2">
													<Button
														variant="ghost"
														size="sm"
														className="h-8 w-8 p-0"
														onClick={() => openEdit(entry)}
													>
														<Pencil className="h-4 w-4" />
													</Button>
													<Button
														variant="ghost"
														size="sm"
														className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
														onClick={() => setDeleteTarget(entry)}
													>
														<Trash2 className="h-4 w-4" />
													</Button>
												</div>
											</div>
										</CardContent>
									</Card>
								))}
							</CollapsibleContent>
						</Collapsible>
					))}
				</div>
			)}

			<Dialog
				open={dialogOpen}
				onOpenChange={(open) => {
					setDialogOpen(open);
					if (!open) {
						setEditingEntry(null);
						resetForm();
					}
				}}
			>
				<DialogContent className="sm:max-w-[500px]">
					<DialogHeader>
						<DialogTitle>
							{editingEntry ? "Edit diary entry" : "New diary entry"}
						</DialogTitle>
					</DialogHeader>
					<form onSubmit={handleSubmit} className="space-y-4">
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
										<Calendar className="mr-2 h-4 w-4" />
										{entryDate
											? format(entryDate, "EEE, MMM d, yyyy")
											: "Pick a date"}
									</Button>
								</PopoverTrigger>
								<PopoverContent className="w-auto p-0" align="start">
									<CalendarComponent
										mode="single"
										selected={entryDate}
										onSelect={(d) => {
											if (d) setEntryDate(d);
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
								{weatherOptions.map((opt) => {
									const Icon = opt.icon;
									return (
										<Button
											key={opt.value}
											type="button"
											variant={
												weatherConditions === opt.value
													? "default"
													: "outline"
											}
											size="sm"
											className="gap-1"
											onClick={() =>
												setWeatherConditions(
													weatherConditions === opt.value
														? null
														: opt.value,
												)
											}
										>
											<Icon className="h-4 w-4" />
											{opt.label}
										</Button>
									);
								})}
							</div>
						</div>
						<div className="space-y-2">
							<Label>Notes</Label>
							<Textarea
								value={notes}
								onChange={(e) => setNotes(e.target.value)}
								placeholder="What happened on site…"
								rows={3}
							/>
						</div>
						<div className="space-y-2">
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
									{uploadingPhotos ? (
										"Uploading…"
									) : (
										<>
											<Upload className="mr-1 h-4 w-4" />
											Add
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
							{photoPaths.length > 0 ? (
								<div className="grid grid-cols-3 gap-2">
									{photoPaths.map((path) => (
										<PhotoThumb
											key={path}
											path={path}
											getSignedUrl={getSignedUrl}
											onRemove={() => removePhoto(path)}
										/>
									))}
								</div>
							) : (
								<p className="text-muted-foreground text-sm">
									No photos. Click Add to upload.
								</p>
							)}
						</div>
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => {
									setDialogOpen(false);
									setEditingEntry(null);
									resetForm();
								}}
							>
								Cancel
							</Button>
							<Button
								type="submit"
								disabled={
									createEntry.isPending ||
									updateEntry.isPending
								}
							>
								{editingEntry
									? updateEntry.isPending
										? "Saving…"
										: "Save"
									: createEntry.isPending
										? "Adding…"
										: "Add entry"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			<AlertDialog
				open={!!deleteTarget}
				onOpenChange={() => setDeleteTarget(null)}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete diary entry</AlertDialogTitle>
						<AlertDialogDescription>
							Are you sure you want to delete the entry for{" "}
							{deleteTarget
								? format(
										new Date(
											deleteTarget.entry_date + "T00:00:00",
										),
										"MMMM d, yyyy",
									)
								: ""}
							? This cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (deleteTarget) deleteEntry.mutate(deleteTarget.id);
							}}
							disabled={deleteEntry.isPending}
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
						>
							{deleteEntry.isPending ? "Deleting…" : "Delete"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

function PhotoThumb({
	path,
	getSignedUrl,
	onRemove,
}: {
	path: string;
	getSignedUrl: (path: string) => Promise<string>;
	onRemove: () => void;
}) {
	const [src, setSrc] = useState<string | null>(null);
	useEffect(() => {
		let cancelled = false;
		getSignedUrl(path).then((url) => {
			if (!cancelled) setSrc(url);
		});
		return () => {
			cancelled = true;
		};
	}, [path, getSignedUrl]);
	return (
		<div className="relative group aspect-square overflow-hidden rounded-lg border">
			{src ? (
				<img
					src={src}
					alt="Diary"
					className="h-full w-full object-cover"
				/>
			) : (
				<div className="flex h-full w-full items-center justify-center bg-muted">
					<Camera className="h-6 w-6 text-muted-foreground" />
				</div>
			)}
			<button
				type="button"
				onClick={onRemove}
				className="absolute top-1 right-1 rounded-full bg-destructive p-1 text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
			>
				<X className="h-3 w-3" />
			</button>
		</div>
	);
}

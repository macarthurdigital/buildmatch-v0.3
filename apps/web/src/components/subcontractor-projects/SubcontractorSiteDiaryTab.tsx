"use client";

import { format } from "date-fns";
import {
	BookOpen,
	Calendar,
	Camera,
	ChevronDown,
	Cloud,
	CloudRain,
	Plus,
	Snowflake,
	Sun,
	Wind,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import SiteDiaryPhotoUploader from "@/components/calendar/SiteDiaryPhotoUploader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

interface DiaryEntry {
	id: string;
	entry_date: string;
	weather_conditions: string | null;
	notes: string | null;
	photos: string[] | null;
	created_at: string;
}

interface SubcontractorSiteDiaryTabProps {
	jobId: string;
	projectId: string | null;
	projectName: string;
	readOnly?: boolean;
}

const weatherOptions = [
	{ value: "sunny", label: "Sunny", icon: Sun },
	{ value: "cloudy", label: "Cloudy", icon: Cloud },
	{ value: "rainy", label: "Rainy", icon: CloudRain },
	{ value: "windy", label: "Windy", icon: Wind },
	{ value: "snowy", label: "Snowy", icon: Snowflake },
];

const getWeatherIcon = (weather: string | null) => {
	if (!weather) return <Cloud className="h-4 w-4" />;
	const opt = weatherOptions.find((w) => w.value === weather);
	if (opt) {
		const Icon = opt.icon;
		return <Icon className="h-4 w-4" />;
	}
	return <Cloud className="h-4 w-4" />;
};

export default function SubcontractorSiteDiaryTab({
	jobId,
	projectId,
	projectName,
	readOnly = false,
}: SubcontractorSiteDiaryTabProps) {
	const { profile } = useAuth();
	const [entries, setEntries] = useState<DiaryEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [saving, setSaving] = useState(false);
	const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

	// Form state
	const [entryDate, setEntryDate] = useState(format(new Date(), "yyyy-MM-dd"));
	const [weather, setWeather] = useState("");
	const [notes, setNotes] = useState("");
	const [photos, setPhotos] = useState<string[]>([]);

	// Group entries by month
	const groupedEntries = useMemo(() => {
		const groups: Record<string, DiaryEntry[]> = {};
		for (const entry of entries) {
			const monthKey = format(
				new Date(entry.entry_date + "T00:00:00"),
				"MMMM yyyy",
			);
			if (!groups[monthKey]) groups[monthKey] = [];
			groups[monthKey].push(entry);
		}
		return groups;
	}, [entries]);

	// Auto-expand the first month
	useEffect(() => {
		const months = Object.keys(groupedEntries);
		if (months.length > 0 && !expandedMonth) {
			setExpandedMonth(months[0]);
		}
	}, [groupedEntries]);

	useEffect(() => {
		fetchEntries();
	}, [jobId]);

	const fetchEntries = async () => {
		try {
			// Subcontractors store diary entries keyed to the builder's project
			// or to their own sub_site_diary_entries table
			const { data, error } = await supabase
				.from("sub_site_diary_entries")
				.select("*")
				.eq("job_id", jobId)
				.order("entry_date", { ascending: false });

			if (error) throw error;
			setEntries(data || []);
		} catch (error) {
			logger.error("Error fetching diary entries:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleSave = async () => {
		if (!profile?.id || !entryDate) return;

		setSaving(true);
		try {
			const { error } = await supabase.from("sub_site_diary_entries").insert({
				subcontractor_id: profile.id,
				job_id: jobId,
				project_id: projectId,
				entry_date: entryDate,
				weather_conditions: weather || null,
				notes: notes || null,
				photos: photos.length > 0 ? photos : null,
			});

			if (error) {
				if (error.code === "23505") {
					toast.error("An entry for this date already exists");
				} else {
					throw error;
				}
				return;
			}

			toast.success("Site diary entry saved");
			setDialogOpen(false);
			resetForm();
			fetchEntries();
		} catch (error: any) {
			logger.error("Error saving diary entry:", error);
			toast.error("Failed to save diary entry");
		} finally {
			setSaving(false);
		}
	};

	const resetForm = () => {
		setEntryDate(format(new Date(), "yyyy-MM-dd"));
		setWeather("");
		setNotes("");
		setPhotos([]);
	};

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div>
					<h3 className="font-semibold text-lg">Site Diary</h3>
					<p className="text-muted-foreground text-sm">
						Record daily site activity, weather, and photos
					</p>
				</div>
				{!readOnly && (
					<Button onClick={() => setDialogOpen(true)}>
						<Plus className="mr-2 h-4 w-4" />
						New Entry
					</Button>
				)}
			</div>

			{loading ? (
				<div className="space-y-3">
					{[1, 2, 3].map((i) => (
						<div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
					))}
				</div>
			) : entries.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<BookOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No Diary Entries</h3>
						<p className="mb-4 text-muted-foreground">
							Start recording your daily site activity
						</p>
						<Button variant="outline" onClick={() => setDialogOpen(true)}>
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
							onOpenChange={(open) => setExpandedMonth(open ? month : null)}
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
												className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${expandedMonth === month ? "rotate-180" : ""}`}
											/>
										</div>
									</CardContent>
								</Card>
							</CollapsibleTrigger>
							<CollapsibleContent className="mt-2 ml-2 space-y-2">
								{monthEntries.map((entry) => (
									<Card key={entry.id}>
										<CardContent className="p-4">
											<div className="flex items-start justify-between gap-4">
												<div className="min-w-0 flex-1">
													<div className="mb-2 flex items-center gap-3">
														<Calendar className="h-4 w-4 text-primary" />
														<span className="font-semibold">
															{format(
																new Date(entry.entry_date + "T00:00:00"),
																"EEEE, MMMM d, yyyy",
															)}
														</span>
														{entry.weather_conditions && (
															<Badge variant="secondary" className="gap-1">
																{getWeatherIcon(entry.weather_conditions)}
																{entry.weather_conditions}
															</Badge>
														)}
													</div>
													{entry.notes && (
														<p className="whitespace-pre-wrap text-muted-foreground text-sm">
															{entry.notes}
														</p>
													)}
													{entry.photos && entry.photos.length > 0 && (
														<div className="mt-2 flex items-center gap-2">
															<Camera className="h-4 w-4 text-muted-foreground" />
															<span className="text-muted-foreground text-sm">
																{entry.photos.length} photo(s)
															</span>
														</div>
													)}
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

			{/* New Entry Dialog */}
			<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
				<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[500px]">
					<DialogHeader>
						<DialogTitle>New Site Diary Entry</DialogTitle>
						<DialogDescription>{projectName}</DialogDescription>
					</DialogHeader>

					<div className="space-y-4 py-4">
						<div className="space-y-2">
							<Label>Date</Label>
							<Input
								type="date"
								value={entryDate}
								onChange={(e) => setEntryDate(e.target.value)}
							/>
						</div>

						<div className="space-y-2">
							<Label>Weather</Label>
							<div className="flex flex-wrap gap-2">
								{weatherOptions.map((option) => {
									const Icon = option.icon;
									const isSelected = weather === option.value;
									return (
										<Button
											key={option.value}
											type="button"
											variant={isSelected ? "default" : "outline"}
											size="sm"
											onClick={() => setWeather(isSelected ? "" : option.value)}
										>
											<Icon className="mr-1 h-4 w-4" />
											{option.label}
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
								placeholder="Work completed, issues, delays, safety observations..."
								rows={4}
							/>
						</div>

						<SiteDiaryPhotoUploader
							photos={photos}
							onPhotosChange={setPhotos}
							projectId={projectId || jobId}
							entryDate={entryDate}
							disabled={saving}
						/>
					</div>

					<DialogFooter>
						<Button variant="outline" onClick={() => setDialogOpen(false)}>
							Cancel
						</Button>
						<Button onClick={handleSave} disabled={saving || !entryDate}>
							{saving ? "Saving..." : "Save Entry"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}

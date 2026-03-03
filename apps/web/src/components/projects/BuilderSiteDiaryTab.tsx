"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
	User,
	Wind,
} from "lucide-react";
import { format } from "date-fns";
import { logger } from "@/lib/logger";
import SiteDiaryDialog from "@/components/calendar/SiteDiaryDialog";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface DiaryEntry {
	id: string;
	entry_date: string;
	weather_conditions: string | null;
	notes: string | null;
	photos: string[] | null;
	created_at: string;
	attendee_count?: number;
}

interface BuilderSiteDiaryTabProps {
	projectId: string;
	projectName: string;
}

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

export default function BuilderSiteDiaryTab({
	projectId,
	projectName,
}: BuilderSiteDiaryTabProps) {
	const [entries, setEntries] = useState<DiaryEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [diaryDialogOpen, setDiaryDialogOpen] = useState(false);
	const [selectedDate, setSelectedDate] = useState(new Date());
	const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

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

	useEffect(() => {
		const months = Object.keys(groupedEntries);
		if (months.length > 0 && !expandedMonth) {
			setExpandedMonth(months[0]);
		}
	}, [groupedEntries, expandedMonth]);

	const fetchEntries = useCallback(async () => {
		try {
			const { data, error } = await supabase
				.from("site_diary_entries")
				.select("id, entry_date, weather_conditions, notes, photos, created_at")
				.eq("project_id", projectId)
				.order("entry_date", { ascending: false });

			if (error) throw error;

			const entriesWithCounts = await Promise.all(
				(data || []).map(async (entry) => {
					const { count } = await supabase
						.from("site_diary_attendees")
						.select("*", { count: "exact", head: true })
						.eq("diary_entry_id", entry.id);
					return { ...entry, attendee_count: count ?? 0 };
				}),
			);

			setEntries(entriesWithCounts);
		} catch (error) {
			logger.error("Error fetching diary entries:", error);
		} finally {
			setLoading(false);
		}
	}, [projectId]);

	useEffect(() => {
		fetchEntries();
	}, [fetchEntries]);

	const handleNewEntry = () => {
		setSelectedDate(new Date());
		setDiaryDialogOpen(true);
	};

	const handleEntryClick = (entry: DiaryEntry) => {
		setSelectedDate(new Date(entry.entry_date + "T00:00:00"));
		setDiaryDialogOpen(true);
	};

	return (
		<div className="space-y-6">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h3 className="font-semibold text-lg">Site Diary</h3>
					<p className="text-muted-foreground text-sm">
						Record daily site activity, weather, attendees, and photos
					</p>
				</div>
				<Button onClick={handleNewEntry}>
					<Plus className="mr-2 h-4 w-4" />
					New Entry
				</Button>
			</div>

			{loading ? (
				<div className="space-y-3">
					{[1, 2, 3].map((i) => (
						<div
							key={i}
							className="h-24 animate-pulse rounded-lg bg-muted"
						/>
					))}
				</div>
			) : entries.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<BookOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No Diary Entries</h3>
						<p className="mb-4 text-muted-foreground">
							Start recording daily site activity for this project
						</p>
						<Button variant="outline" onClick={handleNewEntry}>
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
												className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${expandedMonth === month ? "rotate-180" : ""}`}
											/>
										</div>
									</CardContent>
								</Card>
							</CollapsibleTrigger>
							<CollapsibleContent className="ml-2 mt-2 space-y-2">
								{monthEntries.map((entry) => (
									<Card
										key={entry.id}
										className="cursor-pointer transition-shadow hover:shadow-md"
										onClick={() => handleEntryClick(entry)}
									>
										<CardContent className="p-4">
											<div className="flex items-start justify-between gap-4">
												<div className="min-w-0 flex-1">
													<div className="mb-2 flex items-center gap-3">
														<Calendar className="h-4 w-4 text-primary" />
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
													<div className="mt-2 flex items-center gap-4">
														{entry.photos &&
															entry.photos.length > 0 && (
																<span className="flex items-center gap-1 text-muted-foreground text-sm">
																	<Camera className="h-4 w-4" />
																	{entry.photos.length} photo(s)
																</span>
															)}
														{(entry.attendee_count ?? 0) > 0 && (
															<span className="flex items-center gap-1 text-muted-foreground text-sm">
																<User className="h-4 w-4" />
																{entry.attendee_count} on site
															</span>
														)}
													</div>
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

			<SiteDiaryDialog
				open={diaryDialogOpen}
				onOpenChange={setDiaryDialogOpen}
				date={selectedDate}
				defaultProjectId={projectId}
				onSaved={() => fetchEntries()}
			/>
		</div>
	);
}

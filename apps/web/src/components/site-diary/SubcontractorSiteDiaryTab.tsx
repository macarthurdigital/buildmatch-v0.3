"use client";

import { useEffect, useMemo, useState } from "react";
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
	Trash2,
	User,
	Wind,
	Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import {
	useDeleteSubcontractorSiteDiaryEntry,
	useSubcontractorSiteDiary,
} from "@/hooks/useSubcontractorSiteDiary";
import type { SubSiteDiaryEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SubcontractorSiteDiaryEntryDialog } from "./SubcontractorSiteDiaryEntryDialog";

const weatherIcons = {
	sunny: Sun,
	cloudy: Cloud,
	rainy: CloudRain,
	windy: Wind,
	snowy: Snowflake,
} as const;

function getWeatherIcon(weather: string | null) {
	if (!weather) return <Cloud className="h-4 w-4" />;
	const Icon = weatherIcons[weather as keyof typeof weatherIcons] ?? Cloud;
	return <Icon className="h-4 w-4" />;
}

interface SubcontractorSiteDiaryTabProps {
	jobId: string;
	jobTitle: string;
	ownerSubcontractorId?: string;
}

export function SubcontractorSiteDiaryTab({
	jobId,
	jobTitle,
	ownerSubcontractorId,
}: SubcontractorSiteDiaryTabProps) {
	const diary = useSubcontractorSiteDiary(jobId);
	const deleteEntry = useDeleteSubcontractorSiteDiaryEntry(jobId);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingEntry, setEditingEntry] = useState<SubSiteDiaryEntry | null>(null);
	const [selectedDate, setSelectedDate] = useState<Date>(new Date());
	const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<SubSiteDiaryEntry | null>(null);

	const entries = diary.data ?? [];
	const groupedEntries = useMemo(() => {
		const groups: Record<string, SubSiteDiaryEntry[]> = {};
		for (const entry of entries) {
			const monthKey = format(
				new Date(`${entry.entry_date}T00:00:00`),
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

	function openNewEntry() {
		setEditingEntry(null);
		setSelectedDate(new Date());
		setDialogOpen(true);
	}

	function openEditEntry(entry: SubSiteDiaryEntry) {
		setEditingEntry(entry);
		setSelectedDate(new Date(`${entry.entry_date}T00:00:00`));
		setDialogOpen(true);
	}

	return (
		<div className="space-y-6">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<h3 className="font-semibold text-lg">Private Site Diary</h3>
					<p className="text-muted-foreground text-sm">
						Track work completed, weather, attendees, and photos for this job.
					</p>
				</div>
				<Button onClick={openNewEntry}>
					<Plus className="mr-2 h-4 w-4" />
					New Entry
				</Button>
			</div>

			{diary.isLoading ? (
				<div className="space-y-3">
					{[1, 2, 3].map((item) => (
						<Skeleton key={item} className="h-24 w-full" />
					))}
				</div>
			) : entries.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<BookOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No diary entries yet</h3>
						<p className="mb-4 text-muted-foreground">
							Start recording daily progress for this job.
						</p>
						<Button variant="outline" onClick={openNewEntry}>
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
													{monthEntries.length === 1 ? "y" : "ies"}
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
																new Date(`${entry.entry_date}T00:00:00`),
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
														<p className="line-clamp-3 whitespace-pre-wrap text-muted-foreground text-sm">
															{entry.notes}
														</p>
													)}
													<div className="mt-3 flex flex-wrap items-center gap-4 text-muted-foreground text-sm">
														{entry.photos.length > 0 && (
															<span className="flex items-center gap-1">
																<Camera className="h-4 w-4" />
																{entry.photos.length} photo(s)
															</span>
														)}
														{(entry.attendees?.length ?? 0) > 0 && (
															<span className="flex items-center gap-1">
																<User className="h-4 w-4" />
																{entry.attendees?.length} on site
															</span>
														)}
													</div>
												</div>
												<div className="flex shrink-0 gap-2">
													<Button
														variant="ghost"
														size="sm"
														className="h-8 w-8 p-0"
														onClick={() => openEditEntry(entry)}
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

			<SubcontractorSiteDiaryEntryDialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				jobId={jobId}
				jobTitle={jobTitle}
				ownerSubcontractorId={ownerSubcontractorId}
				entry={editingEntry}
				initialDate={selectedDate}
			/>

			<AlertDialog
				open={!!deleteTarget}
				onOpenChange={(open) => !open && setDeleteTarget(null)}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete site diary entry</AlertDialogTitle>
						<AlertDialogDescription>
							This will permanently remove the diary entry for{" "}
							{deleteTarget
								? format(
										new Date(`${deleteTarget.entry_date}T00:00:00`),
										"MMMM d, yyyy",
									)
								: "this date"}
							.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (deleteTarget) {
									void deleteEntry.mutateAsync(deleteTarget.id);
									setDeleteTarget(null);
								}
							}}
							disabled={deleteEntry.isPending}
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
						>
							{deleteEntry.isPending ? "Deleting..." : "Delete"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

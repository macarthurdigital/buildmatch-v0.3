"use client";

import { eachDayOfInterval, format, parseISO } from "date-fns";
import {
	Building2,
	Calendar,
	Clock,
	Cloud,
	CloudRain,
	Download,
	FileText,
	ImageIcon,
	Loader2,
	MapPin,
	Snowflake,
	Sun,
	User,
	Wind,
	X,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BuilderProfileLink } from "@/components/profile/BuilderProfileLink";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { usePdfDownload } from "@/hooks/usePdfDownload";
import { supabase } from "@/integrations/supabase/client";

interface ShareData {
	id: string;
	project_id: string;
	start_date: string;
	end_date: string;
	client_name: string | null;
	project: {
		name: string;
		address: string;
		suburb: string;
		state: string;
	};
	builder: {
		id?: string;
		full_name: string;
		company_name: string | null;
	};
}

interface DiaryEntry {
	id: string;
	entry_date: string;
	weather_conditions: string | null;
	notes: string | null;
	photos: string[];
	attendees: {
		id: string;
		name: string | null;
		company: string | null;
		trade: string | null;
		arrival_time: string | null;
		departure_time: string | null;
	}[];
}

const weatherIcons: Record<string, typeof Sun> = {
	sunny: Sun,
	cloudy: Cloud,
	rainy: CloudRain,
	windy: Wind,
	snowy: Snowflake,
};

const weatherLabels: Record<string, string> = {
	sunny: "Sunny",
	cloudy: "Cloudy",
	rainy: "Rainy",
	windy: "Windy",
	snowy: "Snowy",
};

export default function SharedSiteDiary() {
	const params = useParams();
	const token =
		typeof params.id === "string" ? params.id : (params.id?.[0] ?? "");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [shareData, setShareData] = useState<ShareData | null>(null);
	const [entries, setEntries] = useState<DiaryEntry[]>([]);
	const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

	useEffect(() => {
		if (!token) {
			setError("Invalid share link");
			setLoading(false);
			return;
		}

		const fetchData = async () => {
			try {
				// Fetch share data via secure RPC function (no direct table access)
				const { data: shareRpc, error: shareRpcError } = await (
					supabase as any
				).rpc("get_site_diary_share_by_token", { p_share_token: token });

				const shareList = Array.isArray(shareRpc) ? shareRpc : [];
				if (shareRpcError || shareList.length === 0) {
					setError("Share link not found or has expired");
					setLoading(false);
					return;
				}

				const shareRow = shareList[0] as {
					id: string;
					project_id: string;
					builder_id: string;
					start_date: string;
					end_date: string;
					client_name: string | null;
				};

				// Fetch project and builder info via separate queries using the IDs from the RPC
				const { data: project } = await supabase
					.from("builder_projects")
					.select("name, address, suburb, state")
					.eq("id", shareRow.project_id)
					.single();

				const { data: builder } = await supabase
					.from("profiles")
					.select("full_name, company_name")
					.eq("id", shareRow.builder_id)
					.single();

				const shareData: ShareData = {
					id: shareRow.id,
					project_id: shareRow.project_id,
					start_date: shareRow.start_date,
					end_date: shareRow.end_date,
					client_name: shareRow.client_name,
					project: project || { name: "", address: "", suburb: "", state: "" },
					builder: builder
						? { id: shareRow.builder_id, ...builder }
						: { full_name: "", company_name: null },
				};

				setShareData(shareData);

				// Fetch diary entries via secure RPC function (validates token server-side)
				const { data: diaryEntries, error: entriesError } = await (
					supabase as any
				).rpc("get_site_diary_entries_by_share_token", {
					p_share_token: token,
				});

				if (entriesError) {
					console.error("Error fetching entries:", entriesError);
					throw entriesError;
				}

				// Filter entries by date range
				const filteredEntries = (diaryEntries || []).filter((entry: any) => {
					const entryDate = entry.entry_date;
					return (
						entryDate >= shareRow.start_date && entryDate <= shareRow.end_date
					);
				});

				// Fetch attendees via secure RPC function (validates token server-side)
				const { data: allAttendees, error: attendeesError } = await (
					supabase as any
				).rpc("get_site_diary_attendees_by_share_token", {
					p_share_token: token,
				});

				if (attendeesError) {
					console.error("Error fetching attendees:", attendeesError);
				}

				// Group attendees by entry
				const attendeesByEntry = (allAttendees || []).reduce(
					(acc: Record<string, any[]>, attendee: any) => {
						const entryId = attendee.diary_entry_id;
						if (!acc[entryId]) acc[entryId] = [];
						acc[entryId].push({
							id: attendee.id,
							name: attendee.name,
							company: attendee.company,
							trade: attendee.trade,
							arrival_time: attendee.arrival_time,
							departure_time: attendee.departure_time,
						});
						return acc;
					},
					{},
				);

				// Combine entries with their attendees
				const entriesWithAttendees = filteredEntries.map((entry: any) => ({
					id: entry.id,
					entry_date: entry.entry_date,
					weather_conditions: entry.weather_conditions,
					notes: entry.notes,
					photos: entry.photos || [],
					attendees: attendeesByEntry[entry.id] || [],
				}));

				// Sort by date
				entriesWithAttendees.sort((a: DiaryEntry, b: DiaryEntry) =>
					a.entry_date.localeCompare(b.entry_date),
				);

				setEntries(entriesWithAttendees);
			} catch (err: any) {
				console.error("Error fetching site diary:", err);
				setError("Failed to load site diary");
			} finally {
				setLoading(false);
			}
		};

		fetchData();
	}, [token]);

	const { downloadPdf, generating } = usePdfDownload();

	const handleDownloadPdf = () => {
		const projectName =
			shareData?.project.name.replace(/[^a-zA-Z0-9]/g, "-") || "site-diary";
		const dateRange = shareData
			? `${format(parseISO(shareData.start_date), "MMM-d")}-${format(parseISO(shareData.end_date), "MMM-d-yyyy")}`
			: "";
		downloadPdf("site-diary-content", {
			filename: `${projectName}-site-diary-${dateRange}.pdf`,
		});
	};

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="space-y-4 text-center">
					<div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
					<p className="text-muted-foreground">Loading site diary...</p>
				</div>
			</div>
		);
	}

	if (error || !shareData) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<Card className="mx-4 w-full max-w-md">
					<CardContent className="space-y-4 pt-6 text-center">
						<FileText className="mx-auto h-12 w-12 text-muted-foreground" />
						<h2 className="font-semibold text-xl">Site Diary Not Found</h2>
						<p className="text-muted-foreground">
							{error || "This share link is invalid or has expired."}
						</p>
					</CardContent>
				</Card>
			</div>
		);
	}

	// Generate all dates in range for display
	const allDates = eachDayOfInterval({
		start: parseISO(shareData.start_date),
		end: parseISO(shareData.end_date),
	});

	const getEntryForDate = (dateStr: string) => {
		return entries.find((e) => e.entry_date === dateStr);
	};

	return (
		<div className="min-h-screen bg-background">
			{/* Wrap everything that should be in the PDF */}
			<div id="site-diary-content">
				{/* Letterhead */}
				<div className="bg-gradient-to-r from-slate-900 to-slate-800 py-4 text-white print:py-3">
					<div className="container mx-auto max-w-4xl px-4">
						<div className="flex items-center justify-between">
							<div className="flex items-center gap-3">
								<div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/20">
									<span className="font-bold text-xl">B</span>
								</div>
								<div>
									<h1 className="font-bold text-xl tracking-tight">
										BuildMatch
									</h1>
									<p className="text-xs opacity-80">Build Better</p>
								</div>
							</div>
							<div className="text-right text-sm opacity-90">
								<p>buildmatch.au</p>
							</div>
						</div>
					</div>
				</div>

				{/* Project Header */}
				<div className="bg-primary py-6 text-primary-foreground print:py-4">
					<div className="container mx-auto max-w-4xl px-4">
						<div className="flex items-center justify-between">
							<div>
								<p className="mb-1 text-xs uppercase tracking-wider opacity-70">
									Site Diary Report
								</p>
								<h2 className="font-bold text-2xl">{shareData.project.name}</h2>
								<p className="mt-1 flex items-center gap-2 opacity-90">
									<MapPin className="h-4 w-4" />
									{shareData.project.address}, {shareData.project.suburb}{" "}
									{shareData.project.state}
								</p>
							</div>
							<Button
								variant="secondary"
								onClick={handleDownloadPdf}
								disabled={generating}
								className="print:hidden"
							>
								{generating ? (
									<>
										<Loader2 className="mr-2 h-4 w-4 animate-spin" />
										Generating...
									</>
								) : (
									<>
										<Download className="mr-2 h-4 w-4" />
										Download PDF
									</>
								)}
							</Button>
						</div>
						<div className="mt-4 flex flex-wrap gap-4 text-sm">
							<div className="flex items-center gap-2">
								<Calendar className="h-4 w-4" />
								{format(parseISO(shareData.start_date), "MMM d")} -{" "}
								{format(parseISO(shareData.end_date), "MMM d, yyyy")}
							</div>
							<div className="flex items-center gap-2">
								<Building2 className="h-4 w-4" />
								{shareData.builder.id ? (
									<BuilderProfileLink
										profileId={shareData.builder.id}
										displayName={
											shareData.builder.company_name ||
											shareData.builder.full_name
										}
										companyName={
											shareData.builder.company_name
												? shareData.builder.full_name
												: null
										}
									/>
								) : (
									shareData.builder.company_name || shareData.builder.full_name
								)}
							</div>
						</div>
					</div>
				</div>

				{/* Content */}
				<div className="container mx-auto max-w-4xl px-4 py-8 print:py-4">
					<div className="space-y-6">
						{allDates.map((date) => {
							const dateStr = format(date, "yyyy-MM-dd");
							const entry = getEntryForDate(dateStr);
							const WeatherIcon = entry?.weather_conditions
								? weatherIcons[entry.weather_conditions]
								: null;

							return (
								<Card key={dateStr} className="print:break-inside-avoid">
									<CardHeader className="pb-3">
										<div className="flex items-center justify-between">
											<CardTitle className="text-lg">
												{format(date, "EEEE, MMMM d, yyyy")}
											</CardTitle>
											{entry?.weather_conditions && WeatherIcon && (
												<Badge
													variant="secondary"
													className="flex items-center gap-1"
												>
													<WeatherIcon className="h-4 w-4" />
													{weatherLabels[entry.weather_conditions]}
												</Badge>
											)}
										</div>
									</CardHeader>
									<CardContent className="space-y-4">
										{!entry ? (
											<p className="text-muted-foreground text-sm italic">
												No diary entry for this date
											</p>
										) : (
											<>
												{/* Notes */}
												{entry.notes && (
													<div>
														<h4 className="mb-1 font-medium text-sm">
															Site Notes
														</h4>
														<p className="whitespace-pre-wrap text-muted-foreground text-sm">
															{entry.notes}
														</p>
													</div>
												)}

												{/* Photos */}
												{entry.photos && entry.photos.length > 0 && (
													<div>
														<h4 className="mb-2 flex items-center gap-2 font-medium text-sm">
															<ImageIcon className="h-4 w-4" />
															Site Photos ({entry.photos.length})
														</h4>
														<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
															{entry.photos.map((photo, idx) => (
																<button
																	key={idx}
																	onClick={() => setLightboxPhoto(photo)}
																	className="aspect-square cursor-pointer overflow-hidden rounded-lg border transition-opacity hover:opacity-90 print:cursor-default"
																>
																	<img
																		src={photo}
																		alt={`Site photo ${idx + 1}`}
																		className="h-full w-full object-cover"
																	/>
																</button>
															))}
														</div>
													</div>
												)}

												{/* Attendees */}
												{entry.attendees && entry.attendees.length > 0 && (
													<div>
														<h4 className="mb-2 flex items-center gap-2 font-medium text-sm">
															<User className="h-4 w-4" />
															Who Was On Site ({entry.attendees.length})
														</h4>
														<div className="grid gap-2">
															{entry.attendees.map((attendee) => (
																<div
																	key={attendee.id}
																	className="flex items-center justify-between rounded-lg bg-muted/50 p-2 text-sm"
																>
																	<div>
																		<span className="font-medium">
																			{attendee.name || "Unknown"}
																		</span>
																		<span className="ml-2 text-muted-foreground">
																			{attendee.company}
																			{attendee.trade && ` • ${attendee.trade}`}
																		</span>
																	</div>
																	{(attendee.arrival_time ||
																		attendee.departure_time) && (
																		<span className="flex items-center gap-1 text-muted-foreground text-xs">
																			<Clock className="h-3 w-3" />
																			{attendee.arrival_time?.substring(0, 5)}
																			{attendee.departure_time &&
																				` - ${attendee.departure_time.substring(0, 5)}`}
																		</span>
																	)}
																</div>
															))}
														</div>
													</div>
												)}

												{/* No content message */}
												{!entry.notes &&
													(!entry.photos || entry.photos.length === 0) &&
													(!entry.attendees ||
														entry.attendees.length === 0) && (
														<p className="text-muted-foreground text-sm italic">
															Entry created but no details recorded
														</p>
													)}
											</>
										)}
									</CardContent>
								</Card>
							);
						})}
					</div>

					{/* Footer */}
					<Separator className="my-8 print:my-4" />
					<div className="text-center text-muted-foreground text-sm print:text-xs">
						<p>Site Diary Report generated on {format(new Date(), "PPP")}</p>
						<p>
							Prepared by{" "}
							{shareData.builder.id ? (
								<BuilderProfileLink
									profileId={shareData.builder.id}
									displayName={
										shareData.builder.company_name ||
										shareData.builder.full_name
									}
									companyName={
										shareData.builder.company_name
											? shareData.builder.full_name
											: null
									}
									className="text-primary hover:underline"
								/>
							) : (
								shareData.builder.company_name || shareData.builder.full_name
							)}
						</p>
					</div>
				</div>
			</div>

			{/* Photo Lightbox - outside PDF content */}
			<Dialog
				open={!!lightboxPhoto}
				onOpenChange={() => setLightboxPhoto(null)}
			>
				<DialogContent className="max-w-4xl border-none bg-black/90 p-0 print:hidden">
					<button
						onClick={() => setLightboxPhoto(null)}
						className="absolute top-4 right-4 z-10 rounded-full bg-white/10 p-2 transition-colors hover:bg-white/20"
					>
						<X className="h-6 w-6 text-white" />
					</button>
					{lightboxPhoto && (
						<img
							src={lightboxPhoto}
							alt="Site photo enlarged"
							className="h-auto max-h-[90vh] w-full object-contain"
						/>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}

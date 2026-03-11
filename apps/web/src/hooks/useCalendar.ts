import { useQuery, useQueryClient } from "@tanstack/react-query";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { useCallback } from "react";
import { toDateKey } from "@/components/site-visits/utils";
import { supabase } from "@/integrations/supabase/client";
import { calendarKeys } from "@/lib/query-keys";
import { useToast } from "./use-toast";
import { useAuth } from "./useAuth";
import { useSiteManager } from "./useSiteManager";

export interface CalendarEvent {
	id: string;
	profile_id: string;
	job_id: string | null;
	project_id: string | null;
	title: string;
	description: string | null;
	location: string | null;
	event_date: string;
	start_time: string | null;
	end_time: string | null;
	all_day: boolean;
	reminder_minutes: number | null;
	event_type:
		| "custom"
		| "site_visit"
		| "job_start"
		| "milestone_due"
		| "delivery";
	created_at: string;
	job?: { title: string; id: string } | null;
	project?: { name: string; id: string } | null;
}

export interface SiteVisitEvent {
	id: string;
	job_id: string;
	subcontractor_id: string;
	accepted_date: string;
	time_slots: Record<string, string> | null;
	status: string;
	builder_notes: string | null;
	job?: { title: string; location: string };
	subcontractor?: { full_name: string; company_name: string | null };
}

/** Pending site visit request: proposed_dates in range, for calendar display */
export interface PendingSiteVisitEvent {
	id: string;
	job_id: string;
	proposed_dates: string[];
	time_slots: Record<string, string> | null;
	job?: { title: string; location: string };
}

export interface JobStartEvent {
	id: string;
	title: string;
	description: string;
	start_date: string;
	location: string;
	builder_id: string;
	trade_type: string;
	accepted_subcontractor?: { full_name: string; company_name: string | null };
}

export interface SiteDiaryEntry {
	id: string;
	builder_id?: string;
	subcontractor_id?: string;
	job_id?: string;
	project_id?: string | null;
	entry_date: string;
	weather_conditions: string | null;
	notes: string | null;
	photos?: string[];
	owner_scope?: "builder" | "subcontractor";
	project?: { name: string } | null;
	job?: { id: string; title: string; location: string | null } | null;
	attendees?: SiteDiaryAttendee[];
}

export interface SiteDiaryAttendee {
	id: string;
	diary_entry_id: string;
	subcontractor_id: string | null;
	name: string | null;
	company: string | null;
	trade: string | null;
	notes: string | null;
	arrival_time: string | null;
	departure_time: string | null;
	subcontractor?: { full_name: string; company_name: string | null };
}

/** Job option for subcontractor calendar filter (BuildMatch + external) */
export interface CalendarJobOption {
	id: string;
	title: string;
	source: "buildmatch" | "external";
}

/** @deprecated Use selectedJobIds filter instead */
export type CalendarJobSource = "all" | "buildmatch" | "external";

/** External job start (for calendar display) */
export interface ExternalJobStartEvent {
	id: string;
	title: string;
	start_date: string;
	location: string | null;
	client_name?: string | null;
	trade_type?: string | null;
}

/** External time log (for calendar display) */
export interface ExternalTimeLogEvent {
	id: string;
	external_job_id: string;
	work_date: string;
	hours_worked: number;
	job_title?: string;
}

interface CalendarData {
	customEvents: CalendarEvent[];
	siteVisits: SiteVisitEvent[];
	pendingSiteVisits: PendingSiteVisitEvent[];
	jobStarts: JobStartEvent[];
	siteDiaryEntries: SiteDiaryEntry[];
	externalJobStarts: ExternalJobStartEvent[];
	externalTimeLogs: ExternalTimeLogEvent[];
	/** Subcontractor only: all jobs for filter combobox */
	calendarJobOptions: CalendarJobOption[];
}

interface UseCalendarOptions {
	/** Focus date - used to derive range based on view */
	date?: Date;
	/** Optional explicit date range - when set, overrides month-based range */
	startDate?: Date;
	endDate?: Date;
	/** Legacy: pass month for month-only fetch (defaults to current month) */
	month?: Date;
	projectId?: string;
	viewingAs?: "builder" | "subcontractor";
	/** Subcontractor only: filter by selected job ids (empty = show all) */
	selectedJobIds?: string[];
}

async function fetchCalendarData(params: {
	profileId: string;
	monthStart: string;
	monthEnd: string;
	viewingAs: string;
	profileIds: string[];
}): Promise<CalendarData> {
	const { profileId, monthStart, monthEnd, viewingAs, profileIds } = params;

	const { data: events, error: eventsError } = await supabase
		.from("calendar_events")
		.select(
			`
          *,
          job:jobs(id, title),
          project:builder_projects(id, name)
        `,
		)
		.in("profile_id", profileIds)
		.gte("event_date", monthStart)
		.lte("event_date", monthEnd)
		.order("event_date", { ascending: true });

	if (eventsError) throw eventsError;
	const customEvents = (events as CalendarEvent[]) || [];

	if (viewingAs === "builder") {
		const { data: visits, error: visitsError } = await supabase
			.from("site_visit_requests")
			.select(
				`
            id,
            job_id,
            subcontractor_id,
            accepted_date,
            time_slots,
            status,
            builder_notes,
            job:jobs(title, location),
            subcontractor:profiles(full_name, company_name)
          `,
			)
			.eq("status", "accepted")
			.not("accepted_date", "is", null)
			.gte("accepted_date", monthStart)
			.lte("accepted_date", monthEnd);

		if (visitsError) throw visitsError;
		const siteVisits = (visits as unknown as SiteVisitEvent[]) || [];

		// Pending site visit requests for builder's jobs
		const pendingBuilderQuery = supabase
			.from("site_visit_requests")
			.select(
				`
            id,
            job_id,
            proposed_dates,
            time_slots,
            job:jobs!inner(title, location, builder_id)
          `,
			)
			.eq("status", "pending");
		const pendingFilter =
			profileIds.length === 1
				? pendingBuilderQuery.eq("job.builder_id", profileIds[0])
				: profileIds.length > 1
					? pendingBuilderQuery.or(
							profileIds.map((id) => `job.builder_id.eq.${id}`).join(","),
						)
					: pendingBuilderQuery;
		const { data: pendingVisitsBuilder, error: pendingBuilderErr } =
			await pendingFilter;

		let pendingSiteVisits: PendingSiteVisitEvent[] = [];
		if (!pendingBuilderErr && pendingVisitsBuilder?.length) {
			pendingSiteVisits = (
				pendingVisitsBuilder as unknown as (PendingSiteVisitEvent & {
					job: { builder_id: string; title: string; location: string };
				})[]
			)
				.filter((v) =>
					v.proposed_dates?.some((d) => d >= monthStart && d <= monthEnd),
				)
				.map(({ job, ...v }) => ({
					...v,
					job: job ? { title: job.title, location: job.location } : undefined,
				}));
		}

		const { data: jobs, error: jobsError } = await supabase
			.from("jobs")
			.select(
				`
            id,
            title,
            description,
            start_date,
            location,
            builder_id,
            trade_type
          `,
			)
			.in("builder_id", profileIds)
			.eq("status", "in_progress")
			.not("start_date", "is", null)
			.gte("start_date", monthStart)
			.lte("start_date", monthEnd);

		if (jobsError) throw jobsError;

		const jobsWithSubs = await Promise.all(
			(jobs || []).map(async (job) => {
				const { data: bid } = await supabase
					.from("bids")
					.select("subcontractor:profiles(full_name, company_name)")
					.eq("job_id", job.id)
					.eq("status", "accepted")
					.single();
				return {
					...job,
					accepted_subcontractor: bid?.subcontractor || null,
				} as JobStartEvent;
			}),
		);

		const { data: diaryEntries, error: diaryError } = await supabase
			.from("site_diary_entries")
			.select(
				`
            *,
            project:builder_projects(name)
          `,
			)
			.in("builder_id", profileIds)
			.gte("entry_date", monthStart)
			.lte("entry_date", monthEnd)
			.order("entry_date", { ascending: true });

		if (diaryError) throw diaryError;

		const entriesWithAttendees = await Promise.all(
			(diaryEntries || []).map(async (entry) => {
				const { data: attendees } = await supabase
					.from("site_diary_attendees")
					.select(
						`
                *,
                subcontractor:profiles(full_name, company_name)
              `,
					)
					.eq("diary_entry_id", entry.id);
				return {
					...entry,
					attendees: attendees || [],
				} as SiteDiaryEntry;
			}),
		);

		return {
			customEvents,
			siteVisits,
			pendingSiteVisits,
			jobStarts: jobsWithSubs,
			siteDiaryEntries: entriesWithAttendees,
			externalJobStarts: [],
			externalTimeLogs: [],
			calendarJobOptions: [],
		};
	}

	const { data: visits, error: visitsError } = await supabase
		.from("site_visit_requests")
		.select(
			`
          id,
          job_id,
          subcontractor_id,
          accepted_date,
          time_slots,
          status,
          builder_notes,
          job:jobs(title, location)
        `,
		)
		.eq("subcontractor_id", profileId)
		.eq("status", "accepted")
		.not("accepted_date", "is", null)
		.gte("accepted_date", monthStart)
		.lte("accepted_date", monthEnd);

	if (visitsError) throw visitsError;
	const siteVisits = (visits as unknown as SiteVisitEvent[]) || [];

	// Pending site visit requests: show proposed dates on calendar for subcontractor
	const { data: pendingVisitsRaw, error: pendingError } = await supabase
		.from("site_visit_requests")
		.select(
			`
          id,
          job_id,
          proposed_dates,
          time_slots,
          job:jobs(title, location)
        `,
		)
		.eq("subcontractor_id", profileId)
		.eq("status", "pending");

	if (pendingError) throw pendingError;
	const pendingSiteVisits = (
		(pendingVisitsRaw ?? []) as unknown as PendingSiteVisitEvent[]
	).filter((v) =>
		v.proposed_dates?.some((d) => d >= monthStart && d <= monthEnd),
	);

	const { data: acceptedBids, error: bidsError } = await supabase
		.from("bids")
		.select(
			`
          job:jobs(id, title, description, start_date, location, builder_id, trade_type)
        `,
		)
		.eq("subcontractor_id", profileId)
		.eq("status", "accepted");

	if (bidsError) throw bidsError;

	const jobStarts = (acceptedBids || [])
		.filter((bid) => bid.job?.start_date)
		.filter((bid) => {
			const startDate = bid.job?.start_date;
			return startDate && startDate >= monthStart && startDate <= monthEnd;
		})
		.map((bid) => ({
			id: bid.job!.id,
			title: bid.job!.title,
			description: bid.job!.description,
			start_date: bid.job!.start_date!,
			location: bid.job!.location,
			builder_id: bid.job!.builder_id,
			trade_type: bid.job!.trade_type,
		}));

	const { data: subDiaryEntriesRaw, error: subDiaryError } = await supabase
		.from("sub_site_diary_entries")
		.select(
			`
			*,
			job:jobs(id, title, location)
		`,
		)
		.gte("entry_date", monthStart)
		.lte("entry_date", monthEnd)
		.order("entry_date", { ascending: true });

	if (subDiaryError) throw subDiaryError;

	const subEntriesWithAttendees = await Promise.all(
		((subDiaryEntriesRaw ?? []) as Array<SiteDiaryEntry>).map(async (entry) => {
			const { data: attendees } = await supabase
				.from("sub_site_diary_attendees")
				.select("*")
				.eq("diary_entry_id", entry.id);

			const subcontractorIds = [
				...new Set(
					(attendees ?? [])
						.map((attendee) => attendee.subcontractor_id)
						.filter(Boolean),
				),
			] as string[];
			const { data: attendeeProfiles } =
				subcontractorIds.length > 0
					? await supabase
							.from("profiles")
							.select("id, full_name, company_name")
							.in("id", subcontractorIds)
					: {
							data: [] as Array<{
								id: string;
								full_name: string;
								company_name: string | null;
							}>,
						};
			const profileMap = new Map(
				(attendeeProfiles ?? []).map((profile) => [profile.id, profile]),
			);

			return {
				...entry,
				owner_scope: "subcontractor" as const,
				photos: entry.photos ?? [],
				attendees: (attendees ?? []).map((attendee) => ({
					...attendee,
					subcontractor: attendee.subcontractor_id
						? (profileMap.get(attendee.subcontractor_id) ?? null)
						: null,
				})),
			} as unknown as SiteDiaryEntry;
		}),
	);

	// External jobs: start dates in range (subcontractor only)
	const externalJobStarts: ExternalJobStartEvent[] = [];
	if (profileIds.length > 0) {
		const { data: externalJobs, error: externalJobsError } = await supabase
			.from("external_jobs")
			.select("id, title, start_date, location, client_name, trade_type")
			.in("subcontractor_id", profileIds)
			.not("start_date", "is", null)
			.gte("start_date", monthStart)
			.lte("start_date", monthEnd);

		if (!externalJobsError && externalJobs?.length) {
			externalJobStarts.push(
				...(externalJobs as Array<{
					id: string;
					title: string;
					start_date: string;
					location: string | null;
					client_name: string | null;
					trade_type: string | null;
				}>),
			);
		}
	}

	// External time logs: work dates in range (subcontractor only)
	const externalTimeLogs: ExternalTimeLogEvent[] = [];
	if (profileIds.length > 0) {
		const { data: timeLogsRaw, error: timeLogsError } = await supabase
			.from("external_time_logs")
			.select(
				`
				id,
				external_job_id,
				work_date,
				hours_worked,
				external_jobs(title)
			`,
			)
			.in("subcontractor_id", profileIds)
			.gte("work_date", monthStart)
			.lte("work_date", monthEnd);

		if (!timeLogsError && timeLogsRaw?.length) {
			externalTimeLogs.push(
				...(
					timeLogsRaw as Array<{
						id: string;
						external_job_id: string;
						work_date: string;
						hours_worked: number;
						external_jobs: { title: string } | null;
					}>
				).map((row) => ({
					id: row.id,
					external_job_id: row.external_job_id,
					work_date: row.work_date,
					hours_worked: row.hours_worked,
					job_title: row.external_jobs?.title,
				})),
			);
		}
	}

	// All jobs for filter combobox (BuildMatch + external)
	const calendarJobOptions: CalendarJobOption[] = [];
	const { data: acceptedBidsForJobs } = await supabase
		.from("bids")
		.select("job:jobs(id, title)")
		.eq("subcontractor_id", profileId)
		.eq("status", "accepted");
	const buildMatchFromBids = (acceptedBidsForJobs || [])
		.filter((b: { job: { id: string; title: string } | null }) => b.job?.id)
		.map((b: { job: { id: string; title: string } }) => ({
			id: b.job.id,
			title: b.job.title,
			source: "buildmatch" as const,
		}));
	const { data: siteVisitJobs } = await supabase
		.from("site_visit_requests")
		.select("job:jobs(id, title)")
		.eq("subcontractor_id", profileId);
	const buildMatchFromVisits = (siteVisitJobs || [])
		.filter((v: { job: { id: string; title: string } | null }) => v.job?.id)
		.map((v: { job: { id: string; title: string } }) => ({
			id: v.job.id,
			title: v.job.title,
			source: "buildmatch" as const,
		}));
	const buildMatchIds = new Set<string>();
	for (const j of [...buildMatchFromBids, ...buildMatchFromVisits]) {
		if (!buildMatchIds.has(j.id)) {
			buildMatchIds.add(j.id);
			calendarJobOptions.push(j);
		}
	}
	if (profileIds.length > 0) {
		const { data: externalJobsList } = await supabase
			.from("external_jobs")
			.select("id, title")
			.in("subcontractor_id", profileIds);
		if (externalJobsList?.length) {
			for (const row of externalJobsList as Array<{
				id: string;
				title: string;
			}>) {
				calendarJobOptions.push({
					id: row.id,
					title: row.title,
					source: "external",
				});
			}
		}
	}

	return {
		customEvents,
		siteVisits,
		pendingSiteVisits,
		jobStarts,
		siteDiaryEntries: subEntriesWithAttendees,
		externalJobStarts,
		externalTimeLogs,
		calendarJobOptions,
	};
}

export function useCalendar(options: UseCalendarOptions = {}) {
	const { profile } = useAuth();
	const { isSiteManager, ownerProfileId } = useSiteManager();
	const { toast } = useToast();
	const queryClient = useQueryClient();

	const viewingAs = options.viewingAs ?? profile?.role ?? "subcontractor";
	const profileIds = [profile?.id].filter(Boolean) as string[];
	if (isSiteManager && ownerProfileId) profileIds.push(ownerProfileId);

	const selectedJobIds =
		viewingAs === "subcontractor" ? (options.selectedJobIds ?? []) : undefined;

	// Compute date range: explicit range > month > date-based month
	const monthStart = options.startDate
		? format(options.startDate, "yyyy-MM-dd")
		: format(
				startOfMonth(options.month ?? options.date ?? new Date()),
				"yyyy-MM-dd",
			);
	const monthEnd = options.endDate
		? format(options.endDate, "yyyy-MM-dd")
		: format(
				endOfMonth(options.month ?? options.date ?? new Date()),
				"yyyy-MM-dd",
			);

	// Query key: no selectedJobIds so cache is shared (filter is client-only)
	const queryKey = calendarKeys.all(
		monthStart,
		monthEnd,
		options.projectId,
		viewingAs,
		"",
	);

	const query = useQuery({
		queryKey,
		queryFn: () =>
			fetchCalendarData({
				profileId: profile!.id,
				monthStart,
				monthEnd,
				viewingAs,
				profileIds,
			}),
		enabled: !!profile?.id,
		staleTime: 2 * 60 * 1000,
	});

	const loading = query.isLoading;
	const customEvents = query.data?.customEvents ?? [];
	const siteVisits = query.data?.siteVisits ?? [];
	const pendingSiteVisits = query.data?.pendingSiteVisits ?? [];
	const jobStarts = query.data?.jobStarts ?? [];
	const siteDiaryEntries = query.data?.siteDiaryEntries ?? [];
	const externalJobStarts = query.data?.externalJobStarts ?? [];
	const externalTimeLogs = query.data?.externalTimeLogs ?? [];
	const calendarJobOptions = query.data?.calendarJobOptions ?? [];

	const invalidateCalendar = useCallback(() => {
		queryClient.invalidateQueries({ queryKey });
	}, [queryClient, queryKey]);

	const createEvent = useCallback(
		async (eventData: Partial<CalendarEvent>) => {
			if (!profile?.id) return null;
			try {
				const insertData = {
					profile_id: profile.id,
					title: eventData.title ?? "Untitled Event",
					event_date:
						eventData.event_date ?? new Date().toISOString().split("T")[0],
					description: eventData.description ?? null,
					location: eventData.location ?? null,
					start_time: eventData.start_time ?? null,
					end_time: eventData.end_time ?? null,
					all_day: eventData.all_day ?? false,
					reminder_minutes: eventData.reminder_minutes ?? null,
					event_type: eventData.event_type ?? "custom",
					job_id: eventData.job_id ?? null,
					project_id: eventData.project_id ?? null,
				};
				const { data, error } = await supabase
					.from("calendar_events")
					.insert(insertData)
					.select()
					.single();
				if (error) throw error;
				toast({ title: "Event created successfully" });
				invalidateCalendar();
				return data;
			} catch (err: unknown) {
				toast({
					title: "Error creating event",
					description: err instanceof Error ? err.message : "Unknown error",
					variant: "destructive",
				});
				return null;
			}
		},
		[profile?.id, toast, invalidateCalendar],
	);

	const updateEvent = useCallback(
		async (eventId: string, eventData: Partial<CalendarEvent>) => {
			try {
				const { error } = await supabase
					.from("calendar_events")
					.update(eventData)
					.eq("id", eventId);
				if (error) throw error;
				toast({ title: "Event updated successfully" });
				invalidateCalendar();
				return true;
			} catch (err: unknown) {
				toast({
					title: "Error updating event",
					description: err instanceof Error ? err.message : "Unknown error",
					variant: "destructive",
				});
				return false;
			}
		},
		[toast, invalidateCalendar],
	);

	const deleteEvent = useCallback(
		async (eventId: string) => {
			try {
				const { error } = await supabase
					.from("calendar_events")
					.delete()
					.eq("id", eventId);
				if (error) throw error;
				toast({ title: "Event deleted successfully" });
				invalidateCalendar();
				return true;
			} catch (err: unknown) {
				toast({
					title: "Error deleting event",
					description: err instanceof Error ? err.message : "Unknown error",
					variant: "destructive",
				});
				return false;
			}
		},
		[toast, invalidateCalendar],
	);

	const getEventsForDate = useCallback(
		(date: Date) => {
			const dateStr = format(date, "yyyy-MM-dd");
			type CalendarEventItem = {
				id: string;
				type:
					| "custom"
					| "site_visit"
					| "job_start"
					| "diary"
					| "delivery"
					| "external_job_start"
					| "external_time_log";
				title: string;
				time?: string;
				location?: string;
				data:
					| CalendarEvent
					| SiteVisitEvent
					| JobStartEvent
					| SiteDiaryEntry
					| ExternalJobStartEvent
					| ExternalTimeLogEvent
					| (PendingSiteVisitEvent & {
							_pending?: boolean;
							_displayDate?: string;
					  });
			};
			const events: CalendarEventItem[] = [];

			customEvents
				.filter((e) => e.event_date === dateStr)
				.forEach((e) => {
					events.push({
						id: e.id,
						type: e.event_type === "delivery" ? "delivery" : "custom",
						title: e.event_type === "delivery" ? `🚚 ${e.title}` : e.title,
						time: e.start_time ?? undefined,
						location: e.location ?? undefined,
						data: e,
					});
				});

			siteVisits
				.filter((v) => toDateKey(v.accepted_date) === dateStr)
				.forEach((v) => {
					const timeSlot = v.time_slots?.[toDateKey(v.accepted_date)];
					events.push({
						id: v.id,
						type: "site_visit",
						title: `Site Visit: ${v.job?.title ?? "Unknown Job"}`,
						time: timeSlot ? timeSlot.split("-")[0] : undefined,
						location: v.job?.location,
						data: v,
					});
				});

			// Pending site visit requests: one event per proposed date in range
			pendingSiteVisits.forEach((v) => {
				const proposedOnDate = v.proposed_dates?.filter(
					(d) => toDateKey(d) === dateStr,
				);
				proposedOnDate?.forEach((dateKey) => {
					const timeSlot = v.time_slots?.[toDateKey(dateKey)];
					events.push({
						id: `pending-${v.id}-${dateKey}`,
						type: "site_visit",
						title: `Site Visit (pending): ${v.job?.title ?? "Unknown Job"}`,
						time: timeSlot ? timeSlot.split("-")[0] : undefined,
						location: v.job?.location,
						data: {
							...v,
							_pending: true,
							_displayDate: dateKey,
						},
					});
				});
			});

			jobStarts
				.filter((j) => j.start_date === dateStr)
				.forEach((j) => {
					events.push({
						id: j.id,
						type: "job_start",
						title: `Job Start: ${j.title}`,
						location: j.location,
						data: j,
					});
				});

			siteDiaryEntries
				.filter((d) => d.entry_date === dateStr)
				.forEach((d) => {
					events.push({
						id: d.id,
						type: "diary",
						title: `Site Diary: ${d.job?.title ?? d.project?.name ?? "Project"}`,
						location: d.job?.location ?? undefined,
						data: d,
					});
				});

			// External job starts (subcontractor)
			externalJobStarts
				.filter((j) => j.start_date === dateStr)
				.forEach((j) => {
					events.push({
						id: j.id,
						type: "external_job_start",
						title: `External: ${j.title}`,
						location: j.location ?? undefined,
						data: j,
					});
				});

			// External time logs (subcontractor)
			externalTimeLogs
				.filter((t) => toDateKey(t.work_date) === dateStr)
				.forEach((t) => {
					events.push({
						id: t.id,
						type: "external_time_log",
						title: `${t.hours_worked}h${t.job_title ? ` – ${t.job_title}` : ""}`,
						data: t,
					});
				});

			// Apply job filter (subcontractor only): when selectedJobIds is non-empty, show only events for those jobs
			let filtered = events;
			if (
				viewingAs === "subcontractor" &&
				selectedJobIds &&
				selectedJobIds.length > 0
			) {
				const set = new Set(selectedJobIds);
				filtered = events.filter((e) => {
					const jobId =
						e.type === "custom" || e.type === "delivery"
							? (e.data as CalendarEvent).job_id
							: e.type === "site_visit"
								? (e.data as SiteVisitEvent).job_id
								: e.type === "job_start"
									? (e.data as JobStartEvent).id
									: e.type === "diary"
										? ((e.data as SiteDiaryEntry).job_id ?? null)
										: e.type === "external_job_start"
											? (e.data as ExternalJobStartEvent).id
											: e.type === "external_time_log"
												? (e.data as ExternalTimeLogEvent).external_job_id
												: null;
					return jobId !== null && set.has(jobId);
				});
			}

			return filtered.sort((a, b) => {
				if (!a.time && !b.time) return 0;
				if (!a.time) return 1;
				if (!b.time) return -1;
				return a.time.localeCompare(b.time);
			});
		},
		[
			customEvents,
			siteVisits,
			pendingSiteVisits,
			jobStarts,
			siteDiaryEntries,
			externalJobStarts,
			externalTimeLogs,
			viewingAs,
			selectedJobIds,
		],
	);

	return {
		loading,
		customEvents,
		siteVisits,
		jobStarts,
		siteDiaryEntries,
		externalJobStarts,
		externalTimeLogs,
		calendarJobOptions,
		getEventsForDate,
		createEvent,
		updateEvent,
		deleteEvent,
		refetch: query.refetch,
	};
}

import {
	type UseMutationOptions,
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { subcontractorKeys } from "@/lib/query-keys";
import type { SubSiteDiaryAttendee, SubSiteDiaryEntry } from "@/lib/types";

interface FetchOptions {
	enabled?: boolean;
}

type EntryPayload = {
	entry_date: string;
	notes?: string | null;
	weather_conditions?: string | null;
	photos?: string[];
};

type AttendeePayload = {
	subcontractor_id?: string | null;
	name?: string | null;
	company?: string | null;
	trade?: string | null;
	notes?: string | null;
	arrival_time?: string | null;
	departure_time?: string | null;
};

async function fetchSubcontractorSiteDiaryEntries(
	jobId: string,
): Promise<SubSiteDiaryEntry[]> {
	const { data: entries, error } = await supabase
		.from("sub_site_diary_entries")
		.select("*")
		.eq("job_id", jobId)
		.order("entry_date", { ascending: false });

	if (error) throw error;
	if (!entries?.length) return [];

	const entryIds = entries.map((entry) => entry.id);
	const { data: attendees, error: attendeesError } = await supabase
		.from("sub_site_diary_attendees")
		.select("*")
		.in("diary_entry_id", entryIds)
		.order("created_at", { ascending: true });

	if (attendeesError) throw attendeesError;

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

	return entries.map((entry) => ({
		...entry,
		photos: entry.photos ?? [],
		attendees: (attendees ?? [])
			.filter((attendee) => attendee.diary_entry_id === entry.id)
			.map((attendee) => ({
				...attendee,
				subcontractor: attendee.subcontractor_id
					? (profileMap.get(attendee.subcontractor_id) ?? null)
					: null,
			})) as unknown as SubSiteDiaryAttendee[],
	})) as SubSiteDiaryEntry[];
}

export function useSubcontractorSiteDiary(
	jobId: string | undefined,
	options?: FetchOptions &
		Omit<UseQueryOptions<SubSiteDiaryEntry[], Error>, "queryKey" | "queryFn">,
) {
	return useQuery({
		queryKey: subcontractorKeys.siteDiary(jobId ?? ""),
		queryFn: () => fetchSubcontractorSiteDiaryEntries(jobId!),
		enabled: !!jobId && options?.enabled !== false,
		staleTime: 60 * 1000,
		...options,
	});
}

export function useCreateSubcontractorSiteDiaryEntry(
	jobId: string,
	ownerSubcontractorId?: string,
	options?: UseMutationOptions<SubSiteDiaryEntry, Error, EntryPayload>,
) {
	const queryClient = useQueryClient();
	const { profile } = useAuth();
	const { toast } = useToast();

	return useMutation({
		mutationFn: async (payload: EntryPayload) => {
			const subcontractorId = ownerSubcontractorId ?? profile?.id;
			if (!subcontractorId || !profile?.id) {
				throw new Error("Missing subcontractor context");
			}

			const { data, error } = await supabase
				.from("sub_site_diary_entries")
				.insert({
					job_id: jobId,
					subcontractor_id: subcontractorId,
					created_by_profile_id: profile.id,
					entry_date: payload.entry_date,
					notes: payload.notes ?? null,
					weather_conditions: payload.weather_conditions ?? null,
					photos: payload.photos ?? [],
				})
				.select()
				.single();

			if (error) throw error;
			return {
				...data,
				photos: data.photos ?? [],
				attendees: [],
			} as SubSiteDiaryEntry;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: subcontractorKeys.siteDiary(jobId),
			});
			toast({ title: "Diary entry added" });
		},
		onError: (error) => {
			const description =
				error instanceof Error &&
				"code" in error &&
				(error as { code?: string }).code === "23505"
					? "An entry already exists for this date."
					: error.message;
			toast({
				title: "Unable to add diary entry",
				description,
				variant: "destructive",
			});
		},
		...options,
	});
}

export function useUpdateSubcontractorSiteDiaryEntry(
	jobId: string,
	entryId: string,
	options?: UseMutationOptions<SubSiteDiaryEntry, Error, Partial<EntryPayload>>,
) {
	const queryClient = useQueryClient();
	const { toast } = useToast();

	return useMutation({
		mutationFn: async (payload: Partial<EntryPayload>) => {
			const { data, error } = await supabase
				.from("sub_site_diary_entries")
				.update(payload)
				.eq("id", entryId)
				.eq("job_id", jobId)
				.select()
				.single();

			if (error) throw error;
			return {
				...data,
				photos: data.photos ?? [],
			} as SubSiteDiaryEntry;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: subcontractorKeys.siteDiary(jobId),
			});
			toast({ title: "Diary entry updated" });
		},
		onError: (error) => {
			toast({
				title: "Unable to update diary entry",
				description: error.message,
				variant: "destructive",
			});
		},
		...options,
	});
}

export function useDeleteSubcontractorSiteDiaryEntry(
	jobId: string,
	options?: UseMutationOptions<void, Error, string>,
) {
	const queryClient = useQueryClient();
	const { toast } = useToast();

	return useMutation({
		mutationFn: async (entryId: string) => {
			const { error } = await supabase
				.from("sub_site_diary_entries")
				.delete()
				.eq("id", entryId)
				.eq("job_id", jobId);

			if (error) throw error;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: subcontractorKeys.siteDiary(jobId),
			});
			toast({ title: "Diary entry deleted" });
		},
		onError: (error) => {
			toast({
				title: "Unable to delete diary entry",
				description: error.message,
				variant: "destructive",
			});
		},
		...options,
	});
}

export function useAddSubcontractorSiteDiaryAttendee(
	jobId: string,
	options?: UseMutationOptions<
		SubSiteDiaryAttendee,
		Error,
		{ entryId: string; data: AttendeePayload }
	>,
) {
	const queryClient = useQueryClient();
	const { toast } = useToast();

	return useMutation({
		mutationFn: async ({
			entryId,
			data,
		}: {
			entryId: string;
			data: AttendeePayload;
		}) => {
			const { data: attendee, error } = await supabase
				.from("sub_site_diary_attendees")
				.insert({
					diary_entry_id: entryId,
					...data,
				})
				.select("*")
				.single();

			if (error) throw error;
			let subcontractor = null;
			if (attendee.subcontractor_id) {
				const { data: profile } = await supabase
					.from("profiles")
					.select("id, full_name, company_name")
					.eq("id", attendee.subcontractor_id)
					.maybeSingle();
				subcontractor = profile;
			}
			return { ...attendee, subcontractor } as unknown as SubSiteDiaryAttendee;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: subcontractorKeys.siteDiary(jobId),
			});
			toast({ title: "Attendee added" });
		},
		onError: (error) => {
			toast({
				title: "Unable to add attendee",
				description: error.message,
				variant: "destructive",
			});
		},
		...options,
	});
}

export function useUpdateSubcontractorSiteDiaryAttendee(
	jobId: string,
	options?: UseMutationOptions<
		SubSiteDiaryAttendee,
		Error,
		{ attendeeId: string; data: Partial<AttendeePayload> }
	>,
) {
	const queryClient = useQueryClient();
	const { toast } = useToast();

	return useMutation({
		mutationFn: async ({
			attendeeId,
			data,
		}: {
			attendeeId: string;
			data: Partial<AttendeePayload>;
		}) => {
			const { data: attendee, error } = await supabase
				.from("sub_site_diary_attendees")
				.update(data)
				.eq("id", attendeeId)
				.select("*")
				.single();

			if (error) throw error;
			let subcontractor = null;
			if (attendee.subcontractor_id) {
				const { data: profile } = await supabase
					.from("profiles")
					.select("id, full_name, company_name")
					.eq("id", attendee.subcontractor_id)
					.maybeSingle();
				subcontractor = profile;
			}
			return { ...attendee, subcontractor } as unknown as SubSiteDiaryAttendee;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: subcontractorKeys.siteDiary(jobId),
			});
		},
		onError: (error) => {
			toast({
				title: "Unable to update attendee",
				description: error.message,
				variant: "destructive",
			});
		},
		...options,
	});
}

export function useDeleteSubcontractorSiteDiaryAttendee(
	jobId: string,
	options?: UseMutationOptions<void, Error, string>,
) {
	const queryClient = useQueryClient();
	const { toast } = useToast();

	return useMutation({
		mutationFn: async (attendeeId: string) => {
			const { error } = await supabase
				.from("sub_site_diary_attendees")
				.delete()
				.eq("id", attendeeId);

			if (error) throw error;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: subcontractorKeys.siteDiary(jobId),
			});
			toast({ title: "Attendee removed" });
		},
		onError: (error) => {
			toast({
				title: "Unable to remove attendee",
				description: error.message,
				variant: "destructive",
			});
		},
		...options,
	});
}

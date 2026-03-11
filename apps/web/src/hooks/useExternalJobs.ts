/**
 * Hooks for external jobs: list, detail, and mutations.
 * All calls go through Next.js API routes with Bearer token auth.
 */

import {
	type UseMutationOptions,
	type UseQueryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useAuthHeaders } from "@/hooks/useAuthHeaders";
import type {
	ExternalInvoice,
	ExternalJob,
	ExternalJobDiaryEntry,
	ExternalJobDocument,
	ExternalTimeLog,
} from "@/lib/types";

async function fetchApi<T>(
	url: string,
	options: {
		getHeaders: () => Promise<HeadersInit>;
		method?: string;
		body?: unknown;
	},
): Promise<T> {
	const headers = await options.getHeaders();
	const res = await fetch(url, {
		method: options.method ?? "GET",
		headers:
			options.body != null
				? headers
				: { Authorization: (headers as Record<string, string>).Authorization },
		body: options.body != null ? JSON.stringify(options.body) : undefined,
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		throw new Error(data?.error ?? `Request failed: ${res.status}`);
	}
	return data as T;
}

// ---------------------------------------------------------------------------
// Response types
// ---------------------------------------------------------------------------

interface ExternalJobsResponse {
	jobs: ExternalJob[];
}

interface ExternalJobDetailResponse {
	job: ExternalJob;
	time_logs: ExternalTimeLog[];
	documents: ExternalJobDocument[];
	invoices: ExternalInvoice[];
	diary_entries: ExternalJobDiaryEntry[];
}

interface ExternalJobResponse {
	job: ExternalJob;
}

interface ExternalTimeLogResponse {
	time_log: ExternalTimeLog;
}

interface ExternalTimeLogsResponse {
	time_logs: ExternalTimeLog[];
}

interface ExternalDocumentsResponse {
	documents: ExternalJobDocument[];
}

interface ExternalDocumentResponse {
	document: ExternalJobDocument;
}

interface ExternalInvoicesResponse {
	invoices: ExternalInvoice[];
}

interface ExternalInvoiceResponse {
	invoice: ExternalInvoice;
}

interface ExternalDiaryEntriesResponse {
	entries: ExternalJobDiaryEntry[];
}

interface ExternalDiaryEntryResponse {
	entry: ExternalJobDiaryEntry;
}

// ---------------------------------------------------------------------------
// Query keys
// ---------------------------------------------------------------------------

export const externalJobsKeys = {
	all: ["external-jobs"] as const,
	list: () => [...externalJobsKeys.all, "list"] as const,
	detail: (id: string) => [...externalJobsKeys.all, "detail", id] as const,
	timeLogs: (jobId: string) =>
		[...externalJobsKeys.detail(jobId), "time-logs"] as const,
	documents: (jobId: string) =>
		[...externalJobsKeys.detail(jobId), "documents"] as const,
	invoices: (jobId: string) =>
		[...externalJobsKeys.detail(jobId), "invoices"] as const,
	diary: (jobId: string) =>
		[...externalJobsKeys.detail(jobId), "diary"] as const,
};

// ---------------------------------------------------------------------------
// useExternalJobs – list all external jobs
// ---------------------------------------------------------------------------

export function useExternalJobs(
	options?: { enabled?: boolean } & Omit<
		UseQueryOptions<ExternalJob[], Error>,
		"queryKey" | "queryFn"
	>,
) {
	const { getHeaders } = useAuthHeaders();
	return useQuery({
		queryKey: externalJobsKeys.list(),
		queryFn: async () => {
			const data = await fetchApi<ExternalJobsResponse>("/api/external-jobs", {
				getHeaders,
			});
			return data.jobs;
		},
		enabled: options?.enabled !== false,
		...options,
	});
}

// ---------------------------------------------------------------------------
// useExternalJob – single job with nested time_logs, documents, invoices
// ---------------------------------------------------------------------------

export function useExternalJob(
	id: string | undefined | null,
	options?: { enabled?: boolean } & Omit<
		UseQueryOptions<ExternalJobDetailResponse, Error>,
		"queryKey" | "queryFn"
	>,
) {
	const { getHeaders } = useAuthHeaders();
	return useQuery({
		queryKey: externalJobsKeys.detail(id ?? ""),
		queryFn: async () => {
			const data = await fetchApi<ExternalJobDetailResponse>(
				`/api/external-jobs/${id}`,
				{ getHeaders },
			);
			return data;
		},
		enabled: !!id && options?.enabled !== false,
		staleTime: 60 * 1000,
		...options,
	});
}

// ---------------------------------------------------------------------------
// Mutations: external job CRUD
// ---------------------------------------------------------------------------

type CreateJobBody = Partial<{
	title: string;
	client_name: string;
	client_company: string;
	client_email: string;
	client_phone: string;
	client_address: string;
	trade_type: string;
	location: string;
	hourly_rate: number;
	contract_value: number;
	pricing_type: string;
	start_date: string;
	status: string;
	notes: string;
}> & { title: string };

export function useCreateExternalJob(
	options?: UseMutationOptions<ExternalJob, Error, CreateJobBody>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: CreateJobBody) => {
			const data = await fetchApi<ExternalJobResponse>("/api/external-jobs", {
				getHeaders,
				method: "POST",
				body,
			});
			return data.job;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: externalJobsKeys.list() });
		},
		...options,
	});
}

export function useUpdateExternalJob(
	jobId: string,
	options?: UseMutationOptions<
		ExternalJob,
		Error,
		Partial<CreateJobBody> & { title?: string }
	>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: Partial<CreateJobBody> & { title?: string }) => {
			const data = await fetchApi<ExternalJobResponse>(
				`/api/external-jobs/${jobId}`,
				{ getHeaders, method: "PATCH", body },
			);
			return data.job;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: externalJobsKeys.list() });
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
		},
		...options,
	});
}

export function useDeleteExternalJob(
	options?: UseMutationOptions<void, Error, string>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (id: string) => {
			await fetchApi<{ success: boolean }>(`/api/external-jobs/${id}`, {
				getHeaders,
				method: "DELETE",
			});
		},
		onSuccess: (_, id) => {
			queryClient.invalidateQueries({ queryKey: externalJobsKeys.list() });
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(id),
			});
		},
		...options,
	});
}

// ---------------------------------------------------------------------------
// Time logs mutations
// ---------------------------------------------------------------------------

type CreateTimeLogBody = {
	work_date: string;
	hours_worked?: number;
	workers_count?: number;
	total_amount?: number;
	description?: string;
	worker_details?: unknown[];
	material_items?: unknown[];
	materials_margin_applied?: number;
	timesheet_url?: string;
	attachment_urls?: string[];
};

export function useCreateExternalTimeLog(
	jobId: string,
	options?: UseMutationOptions<ExternalTimeLog, Error, CreateTimeLogBody>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: CreateTimeLogBody) => {
			const data = await fetchApi<ExternalTimeLogResponse>(
				`/api/external-jobs/${jobId}/time-logs`,
				{ getHeaders, method: "POST", body },
			);
			return data.time_log;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.timeLogs(jobId),
			});
		},
		...options,
	});
}

export function useUpdateExternalTimeLog(
	jobId: string,
	logId: string,
	options?: UseMutationOptions<
		ExternalTimeLog,
		Error,
		Partial<CreateTimeLogBody>
	>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: Partial<CreateTimeLogBody>) => {
			const data = await fetchApi<ExternalTimeLogResponse>(
				`/api/external-jobs/${jobId}/time-logs/${logId}`,
				{ getHeaders, method: "PATCH", body },
			);
			return data.time_log;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.timeLogs(jobId),
			});
		},
		...options,
	});
}

export function useDeleteExternalTimeLog(
	jobId: string,
	options?: UseMutationOptions<void, Error, string>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (logId: string) => {
			await fetchApi<{ success: boolean }>(
				`/api/external-jobs/${jobId}/time-logs/${logId}`,
				{ getHeaders, method: "DELETE" },
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.timeLogs(jobId),
			});
		},
		...options,
	});
}

// ---------------------------------------------------------------------------
// Documents mutations
// ---------------------------------------------------------------------------

type CreateDocumentBody = {
	name: string;
	url: string;
	file_size?: number;
	file_type?: string;
	category?: string;
	external_time_log_id?: string;
};

export function useCreateExternalDocument(
	jobId: string,
	options?: UseMutationOptions<ExternalJobDocument, Error, CreateDocumentBody>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: CreateDocumentBody) => {
			const data = await fetchApi<ExternalDocumentResponse>(
				`/api/external-jobs/${jobId}/documents`,
				{ getHeaders, method: "POST", body },
			);
			return data.document;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.documents(jobId),
			});
		},
		...options,
	});
}

export function useDeleteExternalDocument(
	jobId: string,
	options?: UseMutationOptions<void, Error, string>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (docId: string) => {
			await fetchApi<{ success: boolean }>(
				`/api/external-jobs/${jobId}/documents/${docId}`,
				{ getHeaders, method: "DELETE" },
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.documents(jobId),
			});
		},
		...options,
	});
}

// ---------------------------------------------------------------------------
// Diary mutations
// ---------------------------------------------------------------------------

type CreateDiaryEntryBody = {
	entry_date: string;
	notes?: string | null;
	weather_conditions?: string | null;
	photos?: string[];
};

type UpdateDiaryEntryBody = Partial<CreateDiaryEntryBody>;

export function useCreateExternalDiaryEntry(
	jobId: string,
	options?: UseMutationOptions<
		ExternalJobDiaryEntry,
		Error,
		CreateDiaryEntryBody
	>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: CreateDiaryEntryBody) => {
			const data = await fetchApi<ExternalDiaryEntryResponse>(
				`/api/external-jobs/${jobId}/diary`,
				{ getHeaders, method: "POST", body },
			);
			return data.entry;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.diary(jobId),
			});
		},
		...options,
	});
}

export function useUpdateExternalDiaryEntry(
	jobId: string,
	entryId: string,
	options?: UseMutationOptions<
		ExternalJobDiaryEntry,
		Error,
		UpdateDiaryEntryBody
	>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: UpdateDiaryEntryBody) => {
			const data = await fetchApi<ExternalDiaryEntryResponse>(
				`/api/external-jobs/${jobId}/diary/${entryId}`,
				{ getHeaders, method: "PATCH", body },
			);
			return data.entry;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.diary(jobId),
			});
		},
		...options,
	});
}

export function useDeleteExternalDiaryEntry(
	jobId: string,
	options?: UseMutationOptions<void, Error, string>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (entryId: string) => {
			await fetchApi<{ success: boolean }>(
				`/api/external-jobs/${jobId}/diary/${entryId}`,
				{ getHeaders, method: "DELETE" },
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.diary(jobId),
			});
		},
		...options,
	});
}

// ---------------------------------------------------------------------------
// Invoices mutations
// ---------------------------------------------------------------------------

type CreateInvoiceBody = {
	invoice_number: string;
	description?: string;
	amount?: number;
	gst_amount?: number;
	total_inc_gst?: number;
	invoice_date?: string;
	due_date?: string;
	status?: string;
	line_items?: unknown[];
	pdf_url?: string;
};

type UpdateInvoiceBody = Partial<CreateInvoiceBody> & {
	share_token?: string;
};

export function useCreateExternalInvoice(
	jobId: string,
	options?: UseMutationOptions<ExternalInvoice, Error, CreateInvoiceBody>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: CreateInvoiceBody) => {
			const data = await fetchApi<ExternalInvoiceResponse>(
				`/api/external-jobs/${jobId}/invoices`,
				{ getHeaders, method: "POST", body },
			);
			return data.invoice;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.invoices(jobId),
			});
		},
		...options,
	});
}

export function useUpdateExternalInvoice(
	jobId: string,
	invoiceId: string,
	options?: UseMutationOptions<ExternalInvoice, Error, UpdateInvoiceBody>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (body: UpdateInvoiceBody) => {
			const data = await fetchApi<ExternalInvoiceResponse>(
				`/api/external-jobs/${jobId}/invoices/${invoiceId}`,
				{ getHeaders, method: "PATCH", body },
			);
			return data.invoice;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.invoices(jobId),
			});
		},
		...options,
	});
}

/** Update any invoice by passing invoiceId in the mutation variables */
export function useUpdateExternalInvoiceById(
	jobId: string,
	options?: UseMutationOptions<
		ExternalInvoice,
		Error,
		UpdateInvoiceBody & { invoiceId: string }
	>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async ({
			invoiceId,
			...body
		}: UpdateInvoiceBody & { invoiceId: string }) => {
			const data = await fetchApi<ExternalInvoiceResponse>(
				`/api/external-jobs/${jobId}/invoices/${invoiceId}`,
				{ getHeaders, method: "PATCH", body },
			);
			return data.invoice;
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.invoices(jobId),
			});
		},
		...options,
	});
}

export function useDeleteExternalInvoice(
	jobId: string,
	options?: UseMutationOptions<void, Error, string>,
) {
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	return useMutation({
		mutationFn: async (invoiceId: string) => {
			await fetchApi<{ success: boolean }>(
				`/api/external-jobs/${jobId}/invoices/${invoiceId}`,
				{ getHeaders, method: "DELETE" },
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.detail(jobId),
			});
			queryClient.invalidateQueries({
				queryKey: externalJobsKeys.invoices(jobId),
			});
		},
		...options,
	});
}

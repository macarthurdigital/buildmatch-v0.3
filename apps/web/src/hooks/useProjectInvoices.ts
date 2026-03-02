"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { projectKeys } from "@/lib/query-keys";

export interface ProjectInvoiceRow {
	id: string;
	project_id: string;
	job_id: string | null;
	uploaded_by: string;
	subcontractor_id: string | null;
	description: string;
	amount: number;
	invoice_date: string;
	invoice_number: string | null;
	file_url: string;
	file_name: string;
	created_at: string;
	uploader_name: string;
	job_title: string | null;
}

type SupabaseRow = Omit<ProjectInvoiceRow, "uploader_name" | "job_title"> & {
	uploader?: { full_name?: string | null; company_name?: string | null } | null;
	job?: { title?: string | null } | null;
};

export async function fetchProjectInvoices(
	projectId: string,
): Promise<ProjectInvoiceRow[]> {
	const { data, error } = (await (supabase as any)
		.from("project_invoices")
		.select(
			`
			*,
			uploader:profiles!project_invoices_uploaded_by_fkey(full_name, company_name),
			job:jobs(title)
		`,
		)
		.eq("project_id", projectId)
		.order("created_at", { ascending: false })) as {
		data: SupabaseRow[] | null;
		error: Error | null;
	};

	if (error) throw error;

	return (data || []).map((inv) => ({
		...inv,
		uploader_name:
			inv.uploader?.company_name || inv.uploader?.full_name || "Unknown",
		job_title: inv.job?.title ?? null,
	}));
}

export function useProjectInvoices(projectId: string) {
	const query = useQuery({
		queryKey: projectKeys.invoices(projectId),
		queryFn: () => fetchProjectInvoices(projectId),
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	return {
		data: query.data ?? [],
		isLoading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
	};
}

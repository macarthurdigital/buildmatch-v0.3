"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { projectKeys } from "@/lib/query-keys";

export interface ClientInvoiceItemRow {
	id: string;
	project_invoice_id: string;
	amount: number;
	margin_percent: number;
	margin_amount: number;
	total: number;
	description: string | null;
	gst_amount?: number;
}

export interface ClientInvoiceRow {
	id: string;
	invoice_number: string;
	invoice_date: string;
	due_date: string | null;
	client_name: string | null;
	client_email: string | null;
	subtotal: number;
	margin_percent: number;
	margin_amount: number;
	total: number;
	notes: string | null;
	created_at: string;
	file_url?: string | null;
	file_name?: string | null;
	share_token?: string | null;
	bundled_pdf_url?: string | null;
	bundled_pdf_name?: string | null;
	gst_included?: boolean;
	gst_amount?: number;
	items?: ClientInvoiceItemRow[];
	payment_bsb?: string | null;
	payment_account_number?: string | null;
	payment_account_name?: string | null;
	payment_instructions?: string | null;
	builder_abn?: string | null;
	builder_company_address?: string | null;
	company_logo_url?: string | null;
}

async function fetchClientInvoices(
	projectId: string,
): Promise<ClientInvoiceRow[]> {
	const { data: clientData, error: clientError } = (await (supabase as any)
		.from("client_invoices")
		.select("*")
		.eq("project_id", projectId)
		.order("created_at", { ascending: false })) as {
		data: ClientInvoiceRow[] | null;
		error: Error | null;
	};

	if (clientError) throw clientError;
	const list = clientData ?? [];
	if (list.length === 0) return [];

	const clientIds = list.map((c) => c.id);
	const { data: allItems } = (await (supabase as any)
		.from("client_invoice_items")
		.select("*")
		.in("client_invoice_id", clientIds)) as {
		data: ClientInvoiceItemRow[] | null;
	};

	const itemsByInvoice = (allItems ?? []).reduce<
		Record<string, ClientInvoiceItemRow[]>
	>((acc, item) => {
		const cid = (item as unknown as { client_invoice_id: string })
			.client_invoice_id;
		if (!acc[cid]) acc[cid] = [];
		acc[cid].push(item as ClientInvoiceItemRow);
		return acc;
	}, {});

	return list.map((ci) => ({
		...ci,
		items: itemsByInvoice[ci.id] ?? [],
	}));
}

export function useClientInvoices(projectId: string) {
	const query = useQuery({
		queryKey: projectKeys.clientInvoices(projectId),
		queryFn: () => fetchClientInvoices(projectId),
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	return {
		data: query.data ?? [],
		isLoading: query.isLoading,
		error: query.error,
	};
}

"use client";

import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface ContractPreviewParams {
	jobId: string;
	bid_id?: string;
	preview_data?: {
		subcontractor_id: string;
		amount: number;
		pricing_type?: string;
		hourly_rate?: number | null;
		estimated_hours?: number | null;
		estimated_workers?: number | null;
		duration_type?: string | null;
		is_gst_inclusive?: boolean;
		quote_validity_days?: number;
		inclusions?: string | null;
		exclusions?: string | null;
		message?: string | null;
		bid_insurance_public_liability?: boolean;
		bid_insurance_workers_comp?: boolean;
		milestones?: { title: string; description?: string; amount: number }[];
	};
}

export interface ContractDraftResponse {
	pdf_base64: string;
	draft: true;
}

/**
 * Fetches contract draft PDF from POST /api/jobs/[id]/contract with draft: true.
 * Use the returned pdf_base64 to build a data URL: `data:application/pdf;base64,${pdf_base64}`.
 * Client-only; use from pages/components that have session.
 */
export async function fetchContractDraft(
	params: ContractPreviewParams,
): Promise<ContractDraftResponse> {
	const {
		data: { session },
	} = await supabase.auth.getSession();
	if (!session?.access_token) {
		throw new Error("Not authenticated");
	}

	const { jobId, bid_id, preview_data } = params;
	const body: {
		draft: boolean;
		bid_id?: string;
		preview_data?: ContractPreviewParams["preview_data"];
	} = {
		draft: true,
	};
	if (bid_id) body.bid_id = bid_id;
	if (preview_data) body.preview_data = preview_data;

	const res = await fetch(`/api/jobs/${jobId}/contract`, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${session.access_token}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify(body),
	});

	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		throw new Error(data?.error ?? `Request failed (${res.status})`);
	}
	if (!data.pdf_base64 || !data.draft) {
		throw new Error("Invalid response: expected pdf_base64 draft");
	}
	return { pdf_base64: data.pdf_base64, draft: true };
}

/**
 * Hook that provides fetchContractDraft for opening contract preview in a dialog.
 * Call fetchContractDraft({ jobId, bid_id }) then set pdfUrl to `data:application/pdf;base64,${res.pdf_base64}`.
 */
export function useContractPreview() {
	const fetchDraft = useCallback(async (params: ContractPreviewParams) => {
		return fetchContractDraft(params);
	}, []);

	return { fetchContractDraft: fetchDraft };
}

"use client";

import { useCallback, useEffect, useState } from "react";
import type { JobVariation } from "@/components/variations/types";
import { supabase } from "@/integrations/supabase/client";

export function useJobVariations(jobId: string | undefined) {
	const [variations, setVariations] = useState<JobVariation[]>([]);
	const [loading, setLoading] = useState(true);

	const refetch = useCallback(async () => {
		if (!jobId) {
			setVariations([]);
			setLoading(false);
			return;
		}
		setLoading(true);
		try {
			const { data, error } = await supabase
				.from("job_variations")
				.select(
					`
					id,
					job_id,
					requested_by,
					variation_type,
					title,
					description,
					amount_change,
					days_change,
					status,
					reviewed_by,
					reviewed_at,
					review_notes,
					created_at,
					updated_at,
					milestone_id,
					requester:profiles!job_variations_requested_by_fkey(full_name, company_name),
					milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)
				`,
				)
				.eq("job_id", jobId)
				.order("created_at", { ascending: false });

			if (error) {
				setVariations([]);
				return;
			}
			setVariations((data ?? []) as JobVariation[]);
		} finally {
			setLoading(false);
		}
	}, [jobId]);

	useEffect(() => {
		refetch();
	}, [refetch]);

	return { variations, loading, refetch };
}

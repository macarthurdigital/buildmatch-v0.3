"use client";

import { useCallback, useEffect, useState } from "react";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import { supabase } from "@/integrations/supabase/client";

export function useJobMilestones(jobId: string | undefined) {
	const [milestones, setMilestones] = useState<JobMilestone[]>([]);
	const [loading, setLoading] = useState(true);

	const refetch = useCallback(async () => {
		if (!jobId) {
			setMilestones([]);
			setLoading(false);
			return;
		}
		setLoading(true);
		try {
			const { data, error } = await supabase
				.from("job_milestones")
				.select("*")
				.eq("job_id", jobId)
				.order("order_index", { ascending: true });

			if (error) {
				setMilestones([]);
				return;
			}
			setMilestones((data ?? []) as JobMilestone[]);
		} finally {
			setLoading(false);
		}
	}, [jobId]);

	useEffect(() => {
		refetch();
	}, [refetch]);

	return { milestones, loading, refetch };
}

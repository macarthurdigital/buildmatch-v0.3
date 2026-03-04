import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import type { TradeType } from "@/lib/types";

export interface UpcomingCapacityEntry {
	id: string;
	profile_id: string;
	trade: TradeType;
	service_area: string;
	state: string | null;
	start_date: string;
	end_date: string;
	preferred_job_size: string | null;
	notes: string | null;
	workers_available: number | null;
	created_at: string;
	updated_at: string;
	profile?: { full_name: string | null; company_name: string | null } | null;
}

const LIMIT = 10;

export function useUpcomingCapacity(): {
	entries: UpcomingCapacityEntry[];
	loading: boolean;
	error: Error | null;
	refresh: () => Promise<void>;
} {
	const [entries, setEntries] = useState<UpcomingCapacityEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<Error | null>(null);

	const fetchCapacity = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const today = new Date().toISOString().slice(0, 10);
			const { data, error: err } = await supabase
				.from("subcontractor_capacity")
				.select(
					"*, profile:profiles(full_name, company_name)",
				)
				.gte("end_date", today)
				.order("start_date", { ascending: true })
				.limit(LIMIT);

			if (err) throw err;
			setEntries((data as UpcomingCapacityEntry[]) ?? []);
		} catch (e) {
			const err = e instanceof Error ? e : new Error(String(e));
			logger.error("Error fetching upcoming capacity:", err);
			setError(err);
			setEntries([]);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchCapacity();
	}, [fetchCapacity]);

	return { entries, loading, error, refresh: fetchCapacity };
}

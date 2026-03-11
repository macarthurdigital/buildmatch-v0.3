"use client";

import { Clock, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import TimeLogList, {
	type TimeLog,
} from "@/components/time-tracking/TimeLogList";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

interface SubcontractorTimesheetsTabProps {
	jobId: string;
}

export default function SubcontractorTimesheetsTab({
	jobId,
}: SubcontractorTimesheetsTabProps) {
	const { profile } = useAuth();
	const [logs, setLogs] = useState<TimeLog[]>([]);
	const [hourlyRate, setHourlyRate] = useState(0);
	const [marginPercent, setMarginPercent] = useState<number | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (profile?.id) fetchTimesheets();
	}, [profile?.id, jobId]);

	const fetchTimesheets = async () => {
		if (!profile?.id) return;
		try {
			// Get the accepted bid to find hourly rate
			const { data: bid } = await supabase
				.from("bids")
				.select("id, hourly_rate, margin_percent")
				.eq("job_id", jobId)
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted")
				.maybeSingle();

			if (bid?.hourly_rate) {
				setHourlyRate(bid.hourly_rate);
			}
			setMarginPercent(bid?.margin_percent ?? null);

			// Get time logs
			const { data, error } = await supabase
				.from("time_logs")
				.select("*")
				.eq("job_id", jobId)
				.eq("subcontractor_id", profile.id)
				.order("work_date", { ascending: false });

			if (error) throw error;
			setLogs((data || []) as TimeLog[]);
		} catch (error) {
			logger.error("Error fetching timesheets:", error);
		} finally {
			setLoading(false);
		}
	};

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		);
	}

	if (logs.length === 0) {
		return (
			<Card>
				<CardContent className="py-12 text-center">
					<Clock className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<h3 className="mb-2 font-medium text-lg">No Timesheets</h3>
					<p className="text-muted-foreground">
						Time logs submitted for this job will appear here.
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<TimeLogList
			logs={logs}
			hourlyRate={hourlyRate}
			marginPercent={marginPercent}
			userType="subcontractor"
		/>
	);
}

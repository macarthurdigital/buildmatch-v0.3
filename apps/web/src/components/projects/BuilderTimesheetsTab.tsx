"use client";

import { ChevronDown, Clock, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import TimeLogList, {
	type TimeLog,
} from "@/components/time-tracking/TimeLogList";
import TimeLogRejectDialog from "@/components/time-tracking/TimeLogRejectDialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import type { Job } from "@/lib/types";
import { TRADE_TYPE_LABELS } from "@/lib/types";

interface BuilderTimesheetsTabProps {
	projectId: string;
	jobs: Job[];
}

interface JobTimesheetGroup {
	jobId: string;
	jobTitle: string;
	tradeType: string;
	hourlyRate: number;
	marginPercent: number | null;
	logs: TimeLog[];
}

export default function BuilderTimesheetsTab({
	projectId,
	jobs,
}: BuilderTimesheetsTabProps) {
	const [groups, setGroups] = useState<JobTimesheetGroup[]>([]);
	const [loading, setLoading] = useState(true);
	const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
	const [rejectLog, setRejectLog] = useState<TimeLog | null>(null);

	useEffect(() => {
		fetchTimesheets();
	}, [projectId, jobs]);

	const fetchTimesheets = async () => {
		if (jobs.length === 0) {
			setLoading(false);
			return;
		}

		try {
			const jobIds = jobs.map((j) => j.id);

			// Get bids for hourly rates
			const { data: bids } = await supabase
				.from("bids")
				.select("job_id, hourly_rate, margin_percent")
				.in("job_id", jobIds)
				.eq("status", "accepted");

			const rateMap = new Map<string, number>();
			const marginMap = new Map<string, number | null>();
			(bids || []).forEach((b) => {
				if (b.hourly_rate) rateMap.set(b.job_id, b.hourly_rate);
				marginMap.set(b.job_id, b.margin_percent ?? null);
			});

			// Get time logs for all jobs
			const { data: logs, error } = await supabase
				.from("time_logs")
				.select("*")
				.in("job_id", jobIds)
				.order("work_date", { ascending: false });

			if (error) throw error;

			// Group by job
			const groupMap = new Map<string, TimeLog[]>();
			(logs || []).forEach((log) => {
				const existing = groupMap.get(log.job_id) || [];
				existing.push(log as TimeLog);
				groupMap.set(log.job_id, existing);
			});

			const result: JobTimesheetGroup[] = [];
			for (const job of jobs) {
				const jobLogs = groupMap.get(job.id);
				if (jobLogs && jobLogs.length > 0) {
					result.push({
						jobId: job.id,
						jobTitle: job.title,
						tradeType: job.trade_type,
						hourlyRate: rateMap.get(job.id) || 0,
						marginPercent: marginMap.get(job.id) ?? null,
						logs: jobLogs,
					});
				}
			}

			setGroups(result);
			if (result.length > 0) setExpandedJobId(result[0].jobId);
		} catch (error) {
			logger.error("Error fetching timesheets:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleApprove = async (log: TimeLog) => {
		try {
			const { error } = await supabase
				.from("time_logs")
				.update({ status: "approved", approved_at: new Date().toISOString() })
				.eq("id", log.id);

			if (error) throw error;
			toast.success("Timesheet approved");
			fetchTimesheets();
		} catch (error) {
			logger.error("Error approving timesheet:", error);
			toast.error("Failed to approve timesheet");
		}
	};

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		);
	}

	if (groups.length === 0) {
		return (
			<Card>
				<CardContent className="py-12 text-center">
					<Clock className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<h3 className="mb-2 font-medium text-lg">No Timesheets</h3>
					<p className="text-muted-foreground">
						Timesheets submitted by subcontractors for jobs in this project will
						appear here.
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			{groups.map((group) => (
				<Collapsible
					key={group.jobId}
					open={expandedJobId === group.jobId}
					onOpenChange={(open) => setExpandedJobId(open ? group.jobId : null)}
				>
					<CollapsibleTrigger asChild>
						<Card className="cursor-pointer transition-shadow hover:shadow-md">
							<CardContent className="p-4">
								<div className="flex items-center justify-between">
									<div>
										<h4 className="font-semibold">{group.jobTitle}</h4>
										<div className="mt-1 flex items-center gap-3 text-muted-foreground text-sm">
											<span>
												{TRADE_TYPE_LABELS[
													group.tradeType as keyof typeof TRADE_TYPE_LABELS
												] || group.tradeType}
											</span>
											<Badge variant="secondary">
												{group.logs.length} log
												{group.logs.length !== 1 ? "s" : ""}
											</Badge>
										</div>
									</div>
									<ChevronDown
										className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${expandedJobId === group.jobId ? "rotate-180" : ""}`}
									/>
								</div>
							</CardContent>
						</Card>
					</CollapsibleTrigger>
					<CollapsibleContent className="mt-2">
						<TimeLogList
							logs={group.logs}
							hourlyRate={group.hourlyRate}
							marginPercent={group.marginPercent}
							userType="builder"
							onApprove={handleApprove}
							onReject={(log) => setRejectLog(log)}
						/>
					</CollapsibleContent>
				</Collapsible>
			))}

			<TimeLogRejectDialog
				open={!!rejectLog}
				onOpenChange={(open) => !open && setRejectLog(null)}
				log={rejectLog}
				onConfirm={async (log, reason, notes) => {
					try {
						const { error } = await supabase
							.from("time_logs")
							.update({
								status: "rejected",
								rejection_reason: reason,
								rejection_notes: notes,
							})
							.eq("id", log.id);

						if (error) throw error;
						toast.success("Timesheet rejected");
						setRejectLog(null);
						fetchTimesheets();
					} catch (error) {
						logger.error("Error rejecting timesheet:", error);
						toast.error("Failed to reject timesheet");
					}
				}}
			/>
		</div>
	);
}

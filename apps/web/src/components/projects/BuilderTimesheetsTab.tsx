"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronDown, Clock, Download, Loader2 } from "lucide-react";
import { logger } from "@/lib/logger";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import type { Job } from "@/lib/types";
import TimeLogList, { type TimeLog } from "@/components/time-tracking/TimeLogList";
import { TimeLogRejectDialog } from "@/components/time-tracking/TimeLogRejectDialog";
import { TimesheetExportDialog } from "@/components/time-tracking/TimesheetExportDialog";
import { toast } from "sonner";
import { useAuthHeaders } from "@/hooks/useAuthHeaders";

interface BuilderTimesheetsTabProps {
	projectId: string;
	jobs: Job[];
}

interface JobTimesheetGroup {
	jobId: string;
	jobTitle: string;
	tradeType: string;
	hourlyRate: number;
	logs: TimeLog[];
}

export default function BuilderTimesheetsTab({
	projectId,
	jobs,
}: BuilderTimesheetsTabProps) {
	const { getHeaders } = useAuthHeaders();
	const [groups, setGroups] = useState<JobTimesheetGroup[]>([]);
	const [loading, setLoading] = useState(true);
	const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
	const [rejectLog, setRejectLog] = useState<TimeLog | null>(null);
	const [rejecting, setRejecting] = useState(false);
	const [exportJobId, setExportJobId] = useState<string | null>(null);

	const fetchTimesheets = useCallback(async () => {
		if (jobs.length === 0) {
			setLoading(false);
			setGroups([]);
			return;
		}

		try {
			const jobIds = jobs.map((j) => j.id);

			const { data: bids } = await supabase
				.from("bids")
				.select("job_id, hourly_rate")
				.in("job_id", jobIds)
				.eq("status", "accepted");

			const rateMap = new Map<string, number>();
			(bids || []).forEach((b) => {
				if (b.hourly_rate != null) rateMap.set(b.job_id, b.hourly_rate);
			});

			const { data: logs, error } = await supabase
				.from("time_logs")
				.select("*")
				.in("job_id", jobIds)
				.order("work_date", { ascending: false });

			if (error) throw error;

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
						tradeType:
							TRADE_TYPE_LABELS[job.trade_type as keyof typeof TRADE_TYPE_LABELS] ??
							job.trade_type,
						hourlyRate: rateMap.get(job.id) ?? 0,
						logs: jobLogs,
					});
				}
			}

			setGroups(result);
			setExpandedJobId((prev) =>
				prev && result.some((g) => g.jobId === prev) ? prev : result[0]?.jobId ?? null,
			);
		} catch (error) {
			logger.error("Error fetching timesheets:", error);
			toast.error("Failed to load timesheets");
		} finally {
			setLoading(false);
		}
	}, [jobs]);

	useEffect(() => {
		fetchTimesheets();
	}, [fetchTimesheets]);

	const handleApprove = async (log: TimeLog) => {
		try {
			const { error } = await supabase
				.from("time_logs")
				.update({
					status: "approved",
					approved_at: new Date().toISOString(),
				})
				.eq("id", log.id);

			if (error) throw error;
			toast.success("Timesheet approved");
			fetchTimesheets();
		} catch (error) {
			logger.error("Error approving timesheet:", error);
			toast.error("Failed to approve timesheet");
		}
	};

	const handleRejectConfirm = async (
		rejection_reason: string,
		rejection_notes: string,
	) => {
		if (!rejectLog) return;
		setRejecting(true);
		try {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(
				`/api/time-logs/${rejectLog.id}/reject`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						...headers,
					},
					body: JSON.stringify({
						rejection_reason,
						rejection_notes,
					}),
				},
			);
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				throw new Error(data?.error ?? "Failed to reject timesheet");
			}
			toast.success("Timesheet rejected");
			setRejectLog(null);
			fetchTimesheets();
		} catch (error) {
			logger.error("Error rejecting timesheet:", error);
			toast.error(
				error instanceof Error ? error.message : "Failed to reject timesheet",
			);
		} finally {
			setRejecting(false);
		}
	};

	const handleTimesheetExport = useCallback(
		async (jobId: string, dateFrom: string, dateTo: string) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`/api/jobs/${jobId}/timesheet-export`, {
				method: "POST",
				headers: { "Content-Type": "application/json", ...headers },
				body: JSON.stringify({ dateFrom, dateTo }),
			});
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				throw new Error(data?.error ?? "Export failed");
			}
			return res.json() as Promise<{ pdfUrl: string; pdfName: string }>;
		},
		[getHeaders]
	);

	function getDefaultDateRange(logs: TimeLog[]): { from: string; to: string } {
		if (logs.length === 0) {
			const t = new Date();
			const to = t.toISOString().slice(0, 10);
			t.setDate(t.getDate() - 30);
			const from = t.toISOString().slice(0, 10);
			return { from, to };
		}
		const dates = logs.map((l) => l.work_date);
		return {
			from: dates.reduce((a, b) => (a < b ? a : b)),
			to: dates.reduce((a, b) => (a > b ? a : b)),
		};
	}

	if (jobs.length === 0) {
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

	if (loading) {
		return (
			<div className="flex justify-center py-12">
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
					onOpenChange={(open) =>
						setExpandedJobId(open ? group.jobId : null)
					}
				>
					<CollapsibleTrigger asChild>
						<Card className="cursor-pointer transition-shadow hover:shadow-md">
							<CardContent className="p-4">
								<div className="flex items-center justify-between">
									<div>
										<h4 className="font-semibold">{group.jobTitle}</h4>
										<div className="mt-1 flex items-center gap-3 text-muted-foreground text-sm">
											<span>{group.tradeType}</span>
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
						<div className="mb-3 flex justify-end">
							<Button
								variant="outline"
								size="sm"
								onClick={() => setExportJobId(group.jobId)}
								className="gap-2"
							>
								<Download className="h-4 w-4" />
								Export for client
							</Button>
						</div>
						<TimeLogList
							logs={group.logs}
							hourlyRate={group.hourlyRate}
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
				onConfirm={handleRejectConfirm}
				loading={rejecting}
			/>
			{exportJobId && (() => {
				const group = groups.find((g) => g.jobId === exportJobId);
				if (!group) return null;
				const defaultRange = getDefaultDateRange(group.logs);
				return (
					<TimesheetExportDialog
						open={true}
						onOpenChange={(open) => !open && setExportJobId(null)}
						defaultDateFrom={defaultRange.from}
						defaultDateTo={defaultRange.to}
						onExport={(dateFrom, dateTo) =>
							handleTimesheetExport(group.jobId, dateFrom, dateTo)
						}
						title="Export timesheet for client"
					/>
				);
			})()}
		</div>
	);
}

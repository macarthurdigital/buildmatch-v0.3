import { differenceInDays, format } from "date-fns";
import {
	AlertTriangle,
	CheckCircle2,
	ChevronDown,
	ChevronUp,
	Clock,
	XCircle,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { TimesheetLink } from "./TimesheetLink";
import type { MaterialItem } from "@/lib/time-log-types";
import { FileText, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const SWMS_BUCKET = "swms-documents";

/** Link that opens a storage path via signed URL (e.g. for receipts). */
function AttachmentLink({ path, label }: { path: string; label: string }) {
	const [loading, setLoading] = useState(false);
	const handleClick = async (e: React.MouseEvent) => {
		e.preventDefault();
		setLoading(true);
		try {
			const { data, error } = await supabase.storage
				.from(SWMS_BUCKET)
				.createSignedUrl(decodeURIComponent(path), 3600);
			if (error) throw error;
			if (data?.signedUrl) window.open(data.signedUrl, "_blank");
		} catch {
			toast.error("Unable to open file. Please try again.");
		} finally {
			setLoading(false);
		}
	};
	return (
		<button
			type="button"
			onClick={handleClick}
			disabled={loading}
			className="mt-1 flex items-center gap-1 text-primary text-sm hover:underline disabled:opacity-50"
		>
			{loading ? (
				<Loader2 className="h-3 w-3 animate-spin" />
			) : (
				<FileText className="h-3 w-3" />
			)}
			{label}
		</button>
	);
}

function parseMaterialItems(raw: unknown): MaterialItem[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.filter(
			(item): item is { description?: string; amount?: number } =>
				item != null && typeof item === "object",
		)
		.map((item) => ({
			description: typeof item.description === "string" ? item.description : "",
			amount: typeof item.amount === "number" && Number.isFinite(item.amount) ? item.amount : 0,
		}))
		.filter((m) => m.description.trim() !== "" || m.amount > 0);
}

export interface WorkerDetail {
	id: string;
	rate: number;
	hours: number;
}

export interface TimeLog {
	id: string;
	bid_id: string;
	job_id: string;
	subcontractor_id: string;
	hours_worked: number;
	workers_count: number;
	work_date: string;
	description: string | null;
	timesheet_url: string | null;
	status: "pending" | "approved" | "rejected";
	created_at: string;
	approved_at?: string | null;
	total_amount?: number | null;
	worker_details?: WorkerDetail[] | unknown | null;
	/** Materials line items (internal job time logs) */
	material_items?: MaterialItem[] | null;
	/** Margin % applied to materials (internal job time logs) */
	materials_margin_applied?: number | null;
	/** Storage paths for receipt/attachment files (internal job time logs) */
	attachments?: string[] | null;
}

interface TimeLogListProps {
	logs: TimeLog[];
	hourlyRate: number;
	userType: "builder" | "subcontractor";
	onApprove?: (log: TimeLog) => void;
	onReject?: (log: TimeLog) => void;
	loading?: boolean;
}

const statusConfig = {
	pending: {
		icon: Clock,
		label: "Pending",
		variant: "secondary" as const,
	},
	approved: {
		icon: CheckCircle2,
		label: "Approved",
		variant: "default" as const,
	},
	rejected: {
		icon: XCircle,
		label: "Rejected",
		variant: "destructive" as const,
	},
};

export default function TimeLogList({
	logs,
	hourlyRate,
	userType,
	onApprove,
	onReject,
	loading = false,
}: TimeLogListProps) {
	const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

	// Calculate days pending for a log
	const getDaysPending = (log: TimeLog): number => {
		if (log.status !== "pending") return 0;
		return differenceInDays(new Date(), new Date(log.created_at));
	};

	// Get payment rating based on days
	const getPaymentRating = (
		days: number,
	): { stars: number; label: string; color: string } => {
		if (days <= 7)
			return { stars: 5, label: "On time", color: "text-green-600" };
		if (days <= 14)
			return { stars: 4, label: "Slightly late", color: "text-yellow-600" };
		if (days <= 30)
			return { stars: 3, label: "Late", color: "text-orange-600" };
		return { stars: 2, label: "Very late", color: "text-red-600" };
	};

	const parseWorkerDetails = (log: TimeLog): WorkerDetail[] | null => {
		if (!Array.isArray(log.worker_details)) return null;
		const normalized = (log.worker_details as any[])
			.map((w) => ({
				id: String(w?.id ?? ""),
				rate: Number(w?.rate ?? 0),
				hours: Number(w?.hours ?? 0),
			}))
			.filter(
				(w) =>
					w.id &&
					Number.isFinite(w.rate) &&
					Number.isFinite(w.hours) &&
					w.rate > 0 &&
					w.hours > 0,
			);
		return normalized.length > 0 ? (normalized as WorkerDetail[]) : null;
	};

	const getLogHours = (log: TimeLog): number => {
		const workerDetails = parseWorkerDetails(log);
		if (workerDetails)
			return workerDetails.reduce((sum, w) => sum + w.hours, 0);
		return log.hours_worked;
	};

	// Helper to calculate amount for a log (handles legacy data properly)
	const getLogAmount = (log: TimeLog): number => {
		// Use stored total_amount if available (new format)
		if (log.total_amount != null) return log.total_amount;

		// If worker_details exists, prefer summing rate×hours from line items
		const workerDetails = parseWorkerDetails(log);
		if (workerDetails) {
			return workerDetails.reduce((sum, w) => sum + w.rate * w.hours, 0);
		}

		// For legacy data: hours_worked is the TOTAL hours across all workers
		// (Note: old code incorrectly stored average, but we display based on what's stored)
		return getLogHours(log) * hourlyRate;
	};

	// Calculate totals using actual stored amounts where available
	const totalApprovedAmount = logs
		.filter((l) => l.status === "approved")
		.reduce((sum, l) => sum + getLogAmount(l), 0);

	const totalPendingAmount = logs
		.filter((l) => l.status === "pending")
		.reduce((sum, l) => sum + getLogAmount(l), 0);

	const totalApprovedHours = logs
		.filter((l) => l.status === "approved")
		.reduce((sum, l) => sum + getLogHours(l), 0);

	const totalPendingHours = logs
		.filter((l) => l.status === "pending")
		.reduce((sum, l) => sum + getLogHours(l), 0);

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<Clock className="h-5 w-5" />
					Time Logs
				</CardTitle>
				<CardDescription>
					Approved: {totalApprovedHours}hrs ($
					{totalApprovedAmount.toLocaleString()})
					{totalPendingHours > 0 &&
						` • Pending: ${totalPendingHours}hrs ($${totalPendingAmount.toLocaleString()})`}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{logs.length === 0 ? (
					<p className="py-4 text-center text-muted-foreground">
						No time logged yet
					</p>
				) : (
					<div className="space-y-3">
						{logs.map((log) => {
							const config = statusConfig[log.status];
							const StatusIcon = config.icon;

							// Calculate display amount
							const displayAmount = getLogAmount(log);

							// Type guard for worker details
							const workerDetails = parseWorkerDetails(log);
							const hasWorkerDetails =
								workerDetails && workerDetails.length > 0;
							const isExpanded = expandedLogId === log.id;
							const displayHours = getLogHours(log);
							const daysPending = getDaysPending(log);
							const isOverdue = daysPending > 7;

							return (
								<div
									key={log.id}
									className={`overflow-hidden rounded-lg border ${isOverdue ? "border-destructive/50 bg-destructive/5" : ""}`}
								>
									<div className="flex flex-col justify-between gap-3 p-3 sm:flex-row sm:items-center">
										<div className="flex-1">
											<div className="mb-1 flex flex-wrap items-center gap-2">
												<span className="font-medium">
													{log.workers_count > 1
														? `${log.workers_count} workers • ${displayHours} total hrs`
														: `${displayHours} hours`}
												</span>
												<span className="text-muted-foreground">•</span>
												<span className="text-muted-foreground text-sm">
													{format(new Date(log.work_date), "MMM d, yyyy")}
												</span>
												<Badge
													variant={config.variant}
													className="flex items-center gap-1"
												>
													<StatusIcon className="h-3 w-3" />
													{config.label}
												</Badge>
												{log.status === "pending" && userType === "builder" && (
													<div
														className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-sm ${
															daysPending >= 7
																? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
																: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
														}`}
													>
														<Clock className="h-4 w-4 shrink-0" />
														{daysPending >= 7 ? (
															<span>Overdue – pay now to keep 5★</span>
														) : (
															<span>
																Pay within {7 - daysPending}d to be rated 5★
															</span>
														)}
													</div>
												)}
												{log.status === "pending" &&
													userType === "subcontractor" &&
													daysPending > 0 && (
														<Badge
															variant={isOverdue ? "destructive" : "outline"}
															className="flex items-center gap-1"
														>
															{isOverdue && (
																<AlertTriangle className="h-3 w-3" />
															)}
															{daysPending}d pending
														</Badge>
													)}
												{log.status === "pending" &&
													userType === "subcontractor" &&
													daysPending > 0 && (
														<Badge
															variant={isOverdue ? "destructive" : "outline"}
															className="flex items-center gap-1"
														>
															{isOverdue && (
																<AlertTriangle className="h-3 w-3" />
															)}
															{daysPending}d pending
														</Badge>
													)}
											</div>
											{log.description && (
												<p className="text-muted-foreground text-sm">
													{log.description}
												</p>
											)}
											{log.timesheet_url && (
												<TimesheetLink timesheetUrl={log.timesheet_url} />
											)}
											{(() => {
												const materials = parseMaterialItems(log.material_items);
												const hasMaterials = materials.length > 0;
												const margin = log.materials_margin_applied ?? 0;
												const attachmentPaths = Array.isArray(log.attachments)
													? log.attachments
													: [];
												if (!hasMaterials && attachmentPaths.length === 0)
													return null;
												return (
													<div className="mt-2 space-y-1">
														{hasMaterials && (
															<div className="rounded border border-border bg-muted/30 p-2 text-sm">
																<p className="mb-1 font-medium">Materials</p>
																{materials.map((m, i) => (
																	<div
																		key={i}
																		className="flex justify-between text-muted-foreground"
																	>
																		<span>{m.description || "—"}</span>
																		<span>${m.amount.toLocaleString()}</span>
																	</div>
																))}
																{margin > 0 && (
																	<p className="mt-1 text-muted-foreground text-xs">
																		Margin: {margin}%
																	</p>
																)}
															</div>
														)}
														{attachmentPaths.map((path, i) => (
															<AttachmentLink
																key={path}
																path={path}
																label={`Receipt ${i + 1}`}
															/>
														))}
													</div>
												);
											})()}
											{isOverdue && userType === "builder" && (
												<p className="mt-1 flex items-center gap-1 text-destructive text-xs">
													<AlertTriangle className="h-3 w-3" />
													Overdue! Approve to restore posting privileges
												</p>
											)}
										</div>

										<div className="flex items-center gap-3">
											<div className="text-right">
												<p className="font-bold text-lg">
													${displayAmount.toLocaleString()}
												</p>
												{/* Show payment timing for approved logs */}
												{log.status === "approved" &&
													log.approved_at &&
													(() => {
														const daysToApprove = differenceInDays(
															new Date(log.approved_at),
															new Date(log.created_at),
														);
														const rating = getPaymentRating(daysToApprove);
														return (
															<p className={`text-xs ${rating.color}`}>
																{daysToApprove}d to pay • {rating.label}
															</p>
														);
													})()}
												{hasWorkerDetails && (
													<Collapsible
														open={isExpanded}
														onOpenChange={() =>
															setExpandedLogId(isExpanded ? null : log.id)
														}
													>
														<CollapsibleTrigger asChild>
															<Button
																variant="ghost"
																size="sm"
																className="h-6 px-2 text-xs"
															>
																{isExpanded ? (
																	<>
																		Hide details{" "}
																		<ChevronUp className="ml-1 h-3 w-3" />
																	</>
																) : (
																	<>
																		View details{" "}
																		<ChevronDown className="ml-1 h-3 w-3" />
																	</>
																)}
															</Button>
														</CollapsibleTrigger>
													</Collapsible>
												)}
											</div>

											{userType === "builder" && log.status === "pending" && (
												<div className="flex gap-2">
													<Button
														size="sm"
														onClick={() => onApprove?.(log)}
														disabled={loading}
													>
														Approve
													</Button>
													<Button
														size="sm"
														variant="outline"
														onClick={() => onReject?.(log)}
														disabled={loading}
													>
														Reject
													</Button>
												</div>
											)}
										</div>
									</div>

									{/* Worker Details Expandable Section */}
									{hasWorkerDetails && workerDetails && (
										<Collapsible
											open={isExpanded}
											onOpenChange={() =>
												setExpandedLogId(isExpanded ? null : log.id)
											}
										>
											<CollapsibleContent>
												<div className="border-t bg-muted/30 p-3">
													<p className="mb-2 font-medium text-sm">
														Worker Breakdown:
													</p>
													<div className="space-y-1">
														{workerDetails.map((worker, index) => (
															<div
																key={worker.id}
																className="flex justify-between text-sm"
															>
																<span className="text-muted-foreground">
																	Worker {index + 1}: {worker.hours}hrs × $
																	{`${worker.rate}/hr`}
																</span>
																<span className="font-medium">
																	$
																	{(
																		worker.rate * worker.hours
																	).toLocaleString()}
																</span>
															</div>
														))}
														<div className="mt-1 flex justify-between border-t pt-1 font-medium text-sm">
															<span>Total</span>
															<span>${displayAmount.toLocaleString()}</span>
														</div>
													</div>
												</div>
											</CollapsibleContent>
										</Collapsible>
									)}
								</div>
							);
						})}
					</div>
				)}
			</CardContent>
		</Card>
	);
}

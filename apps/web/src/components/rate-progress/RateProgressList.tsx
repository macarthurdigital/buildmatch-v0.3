"use client";

import { differenceInDays, format } from "date-fns";
import { useMemo, useState } from "react";
import {
	AlertTriangle,
	CheckCircle2,
	ChevronDown,
	ChevronUp,
	Clock,
	Info,
	XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { TimesheetLink } from "@/components/time-tracking/TimesheetLink";
import PaymentPolicyBlurb from "@/components/payments/PaymentPolicyBlurb";

export interface RateProgressLog {
	id: string;
	job_id: string;
	bid_rate_item_id: string;
	subcontractor_id: string;
	quantity_completed: number;
	work_date: string;
	notes: string | null;
	receipt_urls: string[] | null;
	status: "pending" | "approved" | "rejected";
	approved_at: string | null;
	rejection_reason: string | null;
	created_at: string;
}

export interface RateItemInfo {
	id: string;
	description: string;
	unit: string;
	unit_rate: number;
	estimated_quantity: number;
}

interface RateProgressListProps {
	logs: RateProgressLog[];
	rateItems: RateItemInfo[];
	userType: "builder" | "subcontractor";
	onApprove?: (logId: string) => void;
	onReject?: (logId: string) => void;
	loading?: boolean;
}

export default function RateProgressList({
	logs,
	rateItems,
	userType,
	onApprove,
	onReject,
	loading,
}: RateProgressListProps) {
	const [expandedId, setExpandedId] = useState<string | null>(null);

	const itemById = useMemo(() => {
		const map = new Map<string, RateItemInfo>();
		for (const item of rateItems) map.set(item.id, item);
		return map;
	}, [rateItems]);

	const approvedTotal = useMemo(() => {
		return logs
			.filter((l) => l.status === "approved")
			.reduce((sum, l) => {
				const item = itemById.get(l.bid_rate_item_id);
				return sum + (item ? l.quantity_completed * item.unit_rate : 0);
			}, 0);
	}, [logs, itemById]);

	const pendingTotal = useMemo(() => {
		return logs
			.filter((l) => l.status === "pending")
			.reduce((sum, l) => {
				const item = itemById.get(l.bid_rate_item_id);
				return sum + (item ? l.quantity_completed * item.unit_rate : 0);
			}, 0);
	}, [logs, itemById]);

	const pendingCount = useMemo(() => logs.filter((l) => l.status === "pending").length, [logs]);

	const itemProgress = useMemo(() => {
		return rateItems.map((item) => {
			const completedQty = logs
				.filter((l) => l.bid_rate_item_id === item.id && l.status === "approved")
				.reduce((s, l) => s + l.quantity_completed, 0);
			const pct =
				item.estimated_quantity > 0
					? Math.min(100, (completedQty / item.estimated_quantity) * 100)
					: 0;
			return { ...item, completedQty, pct };
		});
	}, [logs, rateItems]);

	if (logs.length === 0) {
		return (
			<Card>
				<CardContent className="py-12 text-center">
					<Clock className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<h3 className="mb-2 font-medium text-lg">No Progress Logged</h3>
					<p className="text-muted-foreground">
						{userType === "subcontractor"
							? "Log progress against your rate schedule items as you complete work."
							: "The subcontractor has not logged any progress yet."}
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			<Card>
				<CardHeader className="pb-3">
					<CardTitle className="text-lg">Rate Progress Summary</CardTitle>
				</CardHeader>
				<CardContent className="space-y-4">
					<div className="grid grid-cols-2 gap-4">
						<div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-500/10">
							<p className="text-muted-foreground text-xs">Approved</p>
							<p className="font-bold text-emerald-700 text-lg dark:text-emerald-400">
								${approvedTotal.toLocaleString()}
							</p>
						</div>
						<div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-500/10">
							<p className="text-muted-foreground text-xs">Pending</p>
							<p className="font-bold text-amber-700 text-lg dark:text-amber-400">
								${pendingTotal.toLocaleString()} ({pendingCount})
							</p>
						</div>
					</div>

					<div className="space-y-2">
						{itemProgress.map((item) => (
							<div key={item.id} className="space-y-1">
								<div className="flex justify-between text-xs">
									<span className="truncate text-muted-foreground">
										{item.description}
									</span>
									<span className="shrink-0 font-medium">
										{item.completedQty} / {item.estimated_quantity} {item.unit}
									</span>
								</div>
								<div className="h-2 overflow-hidden rounded-full bg-secondary">
									<div
										className="h-full rounded-full bg-primary transition-all"
										style={{ width: `${item.pct}%` }}
									/>
								</div>
							</div>
						))}
					</div>
				</CardContent>
			</Card>

			<Card>
				<CardHeader className="pb-3">
					<CardTitle className="text-lg">Progress Logs</CardTitle>
					<CardDescription>
						{userType === "builder" && pendingCount > 0
							? `${pendingCount} log${pendingCount > 1 ? "s" : ""} awaiting your approval`
							: "All submitted progress entries"}
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-3">
					{logs.map((log) => {
						const item = itemById.get(log.bid_rate_item_id);
						const lineTotal = item ? log.quantity_completed * item.unit_rate : 0;
						const isExpanded = expandedId === log.id;
						const overdue =
							log.status === "pending" &&
							differenceInDays(new Date(), new Date(log.created_at)) > 7;

						return (
							<Collapsible
								key={log.id}
								open={isExpanded}
								onOpenChange={() =>
									setExpandedId(isExpanded ? null : log.id)
								}
							>
								<div
									className={`rounded-lg border p-3 ${overdue ? "border-amber-400 bg-amber-50/50 dark:bg-amber-500/5" : ""}`}
								>
									<CollapsibleTrigger asChild>
										<button className="flex w-full items-center justify-between gap-3 text-left">
											<div className="flex min-w-0 items-center gap-3">
												{log.status === "approved" ? (
													<CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
												) : log.status === "rejected" ? (
													<XCircle className="h-5 w-5 shrink-0 text-destructive" />
												) : overdue ? (
													<AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
												) : (
													<Clock className="h-5 w-5 shrink-0 text-muted-foreground" />
												)}
												<div className="min-w-0">
													<p className="truncate font-medium text-sm">
														{item?.description || "Unknown item"}
													</p>
													<p className="text-muted-foreground text-xs">
														{format(new Date(log.work_date), "EEE, MMM d")} ·{" "}
														{log.quantity_completed} {item?.unit || "units"}
													</p>
												</div>
											</div>
											<div className="flex shrink-0 items-center gap-2">
												<span className="tabular-nums font-bold text-sm">
													${lineTotal.toLocaleString()}
												</span>
												<Badge
													variant="secondary"
													className={
														log.status === "approved"
															? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
															: log.status === "rejected"
																? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
																: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
													}
												>
													{log.status}
												</Badge>
												{isExpanded ? (
													<ChevronUp className="h-4 w-4" />
												) : (
													<ChevronDown className="h-4 w-4" />
												)}
											</div>
										</button>
									</CollapsibleTrigger>

									<CollapsibleContent className="mt-3 space-y-3 border-t pt-3">
										<div className="grid grid-cols-2 gap-3 text-sm">
											<div>
												<p className="text-muted-foreground text-xs">Rate</p>
												<p className="font-medium">
													${item?.unit_rate || 0} / {item?.unit || "unit"}
												</p>
											</div>
											<div>
												<p className="text-muted-foreground text-xs">Quantity</p>
												<p className="font-medium">
													{log.quantity_completed} {item?.unit || "units"}
												</p>
											</div>
										</div>

										{log.notes && (
											<div>
												<p className="mb-1 text-muted-foreground text-xs">
													Notes
												</p>
												<p className="text-sm">{log.notes}</p>
											</div>
										)}

										{log.receipt_urls && log.receipt_urls.length > 0 && (
											<div>
												<p className="mb-1 text-muted-foreground text-xs">
													Receipts
												</p>
												<div className="flex flex-wrap gap-2">
													{log.receipt_urls.map((url, i) => (
														<TimesheetLink
															key={`${log.id}-receipt-${i}`}
															timesheetUrl={url}
															label={`Receipt ${i + 1}`}
														/>
													))}
												</div>
											</div>
										)}

										{log.status === "rejected" && log.rejection_reason && (
											<div className="rounded bg-destructive/10 p-2 text-destructive text-sm">
												<strong>Rejected:</strong> {log.rejection_reason}
											</div>
										)}

										{userType === "builder" &&
											log.status === "pending" &&
											onApprove &&
											onReject && (
												<div className="flex gap-2 pt-1">
													<Button
														size="sm"
														onClick={() => onApprove(log.id)}
														disabled={loading}
													>
														<CheckCircle2 className="mr-1 h-4 w-4" />
														Approve
													</Button>
													<Button
														size="sm"
														variant="destructive"
														onClick={() => onReject(log.id)}
														disabled={loading}
													>
														<XCircle className="mr-1 h-4 w-4" />
														Reject
													</Button>
												</div>
											)}

										{overdue && userType === "builder" && (
											<div className="flex items-start gap-2 text-amber-700 text-xs dark:text-amber-400">
												<Info className="mt-0.5 h-3 w-3 shrink-0" />
												<span>
													This entry has been pending for more than 7 days.
													Approve promptly to maintain your \"Pays on Time\"
													rating.
												</span>
											</div>
										)}
									</CollapsibleContent>
								</div>
							</Collapsible>
						);
					})}
				</CardContent>
			</Card>

			{userType === "builder" && (
				<PaymentPolicyBlurb paymentType="hourly" userType="builder" />
			)}
		</div>
	);
}


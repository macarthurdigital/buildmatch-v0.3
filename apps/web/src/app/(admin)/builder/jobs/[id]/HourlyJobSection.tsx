import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import TimeLogList, {
	type TimeLog,
} from "@/components/time-tracking/TimeLogList";
import {
	canShowPayForPayment,
	getHourlyPaymentDisplayState,
} from "@/lib/stripe/payment-intents";
import { CheckCircle, Loader2, XCircle } from "lucide-react";
import { format } from "date-fns";
import { PaymentStatusBadge } from "@/components/milestones/PaymentStatusBadge";
import type { Job } from "@/lib/types";
import type { BidWithSubcontractor } from "./types";

interface HourlyJobSectionProps {
	job: Job;
	acceptedBid: BidWithSubcontractor | undefined;
	timeLogs: TimeLog[];
	completionRequest: any | null;
	approvingCompletion: boolean;
	hourlyPaymentIntent: {
		id: string;
		stripe_payment_intent_id: string;
		status: string;
		amount: number;
		updated_at?: string;
	} | null;
	payingHourly: boolean;
	hourlyPaymentError?: string | null;
	onDismissPaymentError?: () => void;
	refundableRemainingByStripePiId: Record<string, number>;
	getApprovedTimeLogsTotal: (logs: TimeLog[], hourlyRate: number) => number;
	onApproveCompletion: () => void;
	onPayHourly: () => void;
	onRefundHourly?: () => void;
	onApproveTimeLog: (log: TimeLog) => void;
	onRejectTimeLog: (log: TimeLog) => void;
	processingTimeLog: boolean;
	refunding: boolean;
}

export function HourlyJobSection({
	job,
	acceptedBid,
	timeLogs,
	completionRequest,
	approvingCompletion,
	hourlyPaymentIntent,
	payingHourly,
	hourlyPaymentError,
	onDismissPaymentError,
	refundableRemainingByStripePiId,
	getApprovedTimeLogsTotal,
	onApproveCompletion,
	onPayHourly,
	onRefundHourly,
	onApproveTimeLog,
	onRejectTimeLog,
	processingTimeLog,
	refunding,
}: HourlyJobSectionProps) {
	if (
		!acceptedBid ||
		(acceptedBid.pricing_type !== "hourly" && acceptedBid.pricing_type !== "cost_plus") ||
		!acceptedBid.hourly_rate
	) {
		return null;
	}

	const hourlyRate = acceptedBid.hourly_rate;
	const approvedTotal = getApprovedTimeLogsTotal(timeLogs, hourlyRate);

	return (
		<div className="space-y-4">
			{job.status === "in_progress" &&
				completionRequest?.status === "requested" && (
					<Card>
						<CardHeader>
							<CardTitle className="text-lg">Job marked complete</CardTitle>
							<CardDescription>
								The subcontractor marked this hourly job as complete. Approve
								any pending timesheets, then close out the job.
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div className="text-muted-foreground text-sm">
								{timeLogs.some((l) => l.status === "pending")
									? "There are timesheets still awaiting your approval."
									: "All timesheets are approved."}
							</div>
							<Button
								onClick={onApproveCompletion}
								disabled={
									approvingCompletion ||
									timeLogs.some((l) => l.status === "pending")
								}
							>
								{approvingCompletion ? "Completing…" : "Complete Job"}
							</Button>
						</CardContent>
					</Card>
				)}

	{/* Pay for timesheets - when job completed and approved total > 0 */}
	{job.status === "completed" && approvedTotal > 0 && (() => {
		const displayState = getHourlyPaymentDisplayState(hourlyPaymentIntent?.status);
		const amountDollars = hourlyPaymentIntent
			? hourlyPaymentIntent.amount / 100
			: approvedTotal;

		if (!payingHourly && !hourlyPaymentError && displayState === "paid") {
			// Paid state: match milestone paid card layout
			return (
				<Card className="min-w-0 overflow-hidden opacity-70">
					<CardContent className="p-4">
						<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
							<div className="flex min-w-0 flex-1 items-start gap-3">
								<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-500/20">
									<CheckCircle className="h-4 w-4 text-green-600" />
								</div>
								<div className="min-w-0 flex-1">
									<div className="flex flex-wrap items-center gap-2">
										<p className="font-medium">Timesheet payment</p>
										<Badge variant="outline" className="text-xs text-green-600">
											<CheckCircle className="mr-1 h-3 w-3" />
											Paid
										</Badge>
									</div>
									<div className="mt-2 space-y-1">
										{hourlyPaymentIntent?.updated_at && (
											<p className="text-green-600 text-xs">
												Paid on{" "}
												{format(new Date(hourlyPaymentIntent.updated_at), "dd MMM yyyy")}
											</p>
										)}
										<PaymentStatusBadge status={hourlyPaymentIntent?.status ?? "succeeded"} />
									</div>
								</div>
							</div>
							<div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end sm:text-right">
								<p className="font-bold text-lg text-green-600">
									${amountDollars.toLocaleString()}
								</p>
							</div>
						</div>
					</CardContent>
				</Card>
			);
		}

		return (
			<Card className={hourlyPaymentError ? "border-destructive/50 bg-destructive/5" : ""}>
				<CardHeader>
					<CardTitle className="text-lg">Pay for timesheets</CardTitle>
					<CardDescription>
						{payingHourly
							? "Your payment is being processed. This may take a moment."
							: hourlyPaymentError
								? "There was a problem processing your payment."
								: (() => {
										const messages: Record<typeof displayState, string> = {
											paid: "Timesheets have been paid.",
											refunded: "Payment was refunded.",
											partially_refunded: "Payment was partially refunded.",
											disputed: "Payment is disputed.",
											needs_payment:
												"Release payment for approved timesheets to the subcontractor.",
											other:
												"Release payment for approved timesheets to the subcontractor.",
										};
										return messages[displayState];
									})()}
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					{payingHourly ? (
						<>
							<div className="flex items-center gap-3">
								<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
									<Loader2 className="h-4 w-4 animate-spin text-primary" />
								</div>
								<p className="text-sm text-muted-foreground animate-pulse">
									Processing payment — please wait…
								</p>
							</div>
							<span className="font-semibold text-green-600 shrink-0">
								${approvedTotal.toLocaleString()}
							</span>
						</>
					) : hourlyPaymentError ? (
						<>
							<div className="flex items-center gap-3">
								<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive/10">
									<XCircle className="h-4 w-4 text-destructive" />
								</div>
								<div className="flex-1 min-w-0">
									<p className="text-sm text-destructive">
										Payment failed: {hourlyPaymentError}
									</p>
								</div>
							</div>
							<div className="flex items-center gap-2 shrink-0">
								<span className="font-semibold">${approvedTotal.toLocaleString()}</span>
								{onDismissPaymentError && (
									<Button size="sm" variant="outline" onClick={onDismissPaymentError}>
										Dismiss
									</Button>
								)}
							</div>
						</>
					) : (
						<>
							<div className="text-muted-foreground text-sm">
								<span className="font-semibold text-foreground">
									${approvedTotal.toLocaleString()}
								</span>{" "}
								approved total
							</div>
							<div className="flex gap-2">
								{canShowPayForPayment(hourlyPaymentIntent?.status) && (
									<Button onClick={onPayHourly}>
										Pay for timesheets
									</Button>
								)}
							</div>
						</>
					)}
				</CardContent>
			</Card>
		);
	})()}

			<TimeLogList
				logs={timeLogs}
				hourlyRate={hourlyRate}
				userType="builder"
				marginPercent={
					acceptedBid?.pricing_type === "cost_plus"
						? (acceptedBid?.margin_percent ?? null)
						: null
				}
				onApprove={onApproveTimeLog}
				onReject={onRejectTimeLog}
				loading={processingTimeLog}
			/>
		</div>
	);
}

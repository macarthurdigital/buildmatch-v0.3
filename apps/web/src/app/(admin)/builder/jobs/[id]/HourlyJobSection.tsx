import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import TimeLogList, {
	type TimeLog,
} from "@/components/time-tracking/TimeLogList";
import {
	canRefundPaymentIntent,
	canShowPayForPayment,
	getHourlyPaymentDisplayState,
} from "@/lib/stripe/payment-intents";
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
	} | null;
	payingHourly: boolean;
	refundableRemainingByStripePiId: Record<string, number>;
	getApprovedTimeLogsTotal: (logs: TimeLog[], hourlyRate: number) => number;
	onApproveCompletion: () => void;
	onPayHourly: () => void;
	onRefundHourly: () => void;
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
		acceptedBid.pricing_type !== "hourly" ||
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
			{job.status === "completed" && approvedTotal > 0 && (
				<Card>
					<CardHeader>
						<CardTitle className="text-lg">Pay for timesheets</CardTitle>
						<CardDescription>
							{(() => {
								const state = getHourlyPaymentDisplayState(
									hourlyPaymentIntent?.status,
								);
								const messages: Record<typeof state, string> = {
									paid: "Timesheets have been paid.",
									refunded: "Payment was refunded.",
									partially_refunded:
										"Payment was partially refunded.",
									disputed: "Payment is disputed.",
									needs_payment:
										"Release payment for approved timesheets to the subcontractor.",
									other:
										"Release payment for approved timesheets to the subcontractor.",
								};
								return messages[state];
							})()}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<div className="text-muted-foreground text-sm">
							<span className="font-semibold text-foreground">
								${approvedTotal.toLocaleString()}
							</span>{" "}
							approved total
						</div>
						<div className="flex gap-2">
							{hourlyPaymentIntent &&
							canRefundPaymentIntent(hourlyPaymentIntent.status) &&
							(refundableRemainingByStripePiId[
								hourlyPaymentIntent.stripe_payment_intent_id
							] ?? 1) > 0 ? (
								<Button
									variant="outline"
									onClick={onRefundHourly}
									disabled={refunding}
								>
									Refund
								</Button>
							) : null}
							{canShowPayForPayment(hourlyPaymentIntent?.status) && (
								<Button onClick={onPayHourly} disabled={payingHourly}>
									{payingHourly ? "Processing…" : "Pay for timesheets"}
								</Button>
							)}
						</div>
					</CardContent>
				</Card>
			)}

			<TimeLogList
				logs={timeLogs}
				hourlyRate={hourlyRate}
				userType="builder"
				onApprove={onApproveTimeLog}
				onReject={onRejectTimeLog}
				loading={processingTimeLog}
			/>
		</div>
	);
}

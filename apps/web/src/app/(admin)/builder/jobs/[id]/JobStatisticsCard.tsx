import { formatDistanceToNow } from "date-fns";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type { Job } from "@/lib/types";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { TimeLog } from "@/components/time-tracking/TimeLogList";
import type { BidWithSubcontractor } from "./types";

interface JobStatisticsCardProps {
	job: Job;
	bids: BidWithSubcontractor[];
	pendingBids: BidWithSubcontractor[];
	milestones: JobMilestone[];
	timeLogs: TimeLog[];
	acceptedBid: BidWithSubcontractor | undefined;
	refundableRemainingByStripePiId: Record<string, number>;
	hourlyPaymentIntent: {
		id: string;
		stripe_payment_intent_id: string;
		status: string;
		amount: number;
	} | null;
}

export function JobStatisticsCard({
	job,
	bids,
	pendingBids,
	milestones,
	timeLogs,
	acceptedBid,
	refundableRemainingByStripePiId,
	hourlyPaymentIntent,
}: JobStatisticsCardProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">Job Statistics</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex items-center justify-between">
					<span className="text-muted-foreground">Total Bids</span>
					<span className="font-semibold">{bids.length}</span>
				</div>
				<div className="flex items-center justify-between">
					<span className="text-muted-foreground">Pending</span>
					<span className="font-semibold">{pendingBids.length}</span>
				</div>
				<div className="flex items-center justify-between">
					<span className="text-muted-foreground">Posted</span>
					<span className="font-semibold">
						{formatDistanceToNow(new Date(job.created_at), {
							addSuffix: true,
						})}
					</span>
				</div>
				{acceptedBid?.pricing_type !== "hourly" && milestones.length > 0 && (
					<>
						<div className="mt-4 border-t pt-4">
							<div className="flex items-center justify-between">
								<span className="text-muted-foreground">Milestones</span>
								<span className="font-semibold">{milestones.length}</span>
							</div>
						</div>
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Net paid</span>
							<span className="font-semibold text-green-600">
								$
								{Object.values(refundableRemainingByStripePiId)
									.reduce((sum, v) => sum + v, 0)
									.toLocaleString()}
							</span>
						</div>
					</>
				)}
				{(acceptedBid?.pricing_type === "hourly" ||
					acceptedBid?.pricing_type === "cost_plus") &&
					timeLogs.length > 0 && (
					<>
						<div className="mt-4 border-t pt-4">
							<div className="flex items-center justify-between">
								<span className="text-muted-foreground">Time Logs</span>
								<span className="font-semibold">{timeLogs.length}</span>
							</div>
						</div>
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Approved $</span>
							<span className="font-semibold text-green-600">
								$
								{timeLogs
									.filter((l) => l.status === "approved")
									.reduce((sum, l) => {
										if (l.total_amount != null) return sum + l.total_amount;
										if (Array.isArray(l.worker_details)) {
											return (
												sum +
												(l.worker_details as any[]).reduce(
													(s, w) =>
														s + (w.rate || 0) * (w.hours || 0),
													0,
												)
											);
										}
										return (
											sum +
											l.hours_worked * (acceptedBid?.hourly_rate || 0)
										);
									}, 0)
									.toLocaleString()}
							</span>
						</div>
						{hourlyPaymentIntent && (
							<div className="flex items-center justify-between">
								<span className="text-muted-foreground">Paid (net)</span>
								<span className="font-semibold text-green-600">
									$
									{(
										refundableRemainingByStripePiId[
											hourlyPaymentIntent.stripe_payment_intent_id
										] ?? 0
									).toLocaleString()}
								</span>
							</div>
						)}
					</>
				)}
			</CardContent>
		</Card>
	);
}

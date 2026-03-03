import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import MilestoneList, {
	type JobMilestone,
} from "@/components/milestones/MilestoneList";
import type { BidWithSubcontractor } from "./types";
import type { Job } from "@/lib/types";

interface MilestonesSectionProps {
	job: Job;
	acceptedBid: BidWithSubcontractor | undefined;
	milestones: JobMilestone[];
	onApprove: (milestone: JobMilestone) => void;
	onApproveAndPay: (milestone: JobMilestone) => void;
	onDispute: (milestone: JobMilestone) => void;
	onPay: (milestone: JobMilestone) => void;
	onRefund: (milestone: JobMilestone, stripePaymentIntentId: string) => void;
	loading: boolean;
}

export function MilestonesSection({
	job,
	acceptedBid,
	milestones,
	onApprove,
	onApproveAndPay,
	onDispute,
	onPay,
	onRefund,
	loading,
}: MilestonesSectionProps) {
	if (
		!acceptedBid ||
		acceptedBid.pricing_type === "hourly" ||
		milestones.length === 0
	) {
		return null;
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">Payment Milestones</CardTitle>
				<CardDescription>
					Review completed work and release payments for{" "}
					{acceptedBid.subcontractor.full_name}. You have 48 hours to approve
					or dispute each milestone.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<MilestoneList
					milestones={milestones}
					userType="builder"
					onApprove={onApprove}
					onApproveAndPay={onApproveAndPay}
					onDispute={onDispute}
					onPay={onPay}
					onRefund={onRefund}
					loading={loading}
				/>
			</CardContent>
		</Card>
	);
}

"use client";

import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface BidMilestone {
	id: string;
	bid_id: string;
	title: string;
	description: string | null;
	amount: number;
	order_index: number;
}

interface ProposedMilestonesListProps {
	milestones: BidMilestone[];
	totalAmount: number;
}

export default function ProposedMilestonesList({
	milestones,
	totalAmount,
}: ProposedMilestonesListProps) {
	if (milestones.length === 0) {
		return (
			<div className="text-muted-foreground text-sm italic">
				No milestones proposed
			</div>
		);
	}

	const milestoneTotal = milestones.reduce((sum, m) => sum + m.amount, 0);
	const isValid = Math.abs(totalAmount - milestoneTotal) < 0.01;

	return (
		<div className="space-y-2">
			<div className="flex items-center gap-2 font-medium text-muted-foreground text-sm">
				<span>Proposed Payment Milestones</span>
				{isValid && (
					<Badge variant="secondary" className="gap-1 text-xs">
						<CheckCircle2 className="h-3 w-3" />
						Valid
					</Badge>
				)}
			</div>
			<div className="space-y-2">
				{milestones
					.sort((a, b) => a.order_index - b.order_index)
					.map((milestone, index) => (
						<div
							key={milestone.id}
							className="flex items-center justify-between rounded-md bg-secondary/30 p-2"
						>
							<div className="flex items-center gap-2">
								<span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted font-medium text-xs">
									{index + 1}
								</span>
								<div>
									<p className="font-medium text-sm">{milestone.title}</p>
									{milestone.description && (
										<p className="text-muted-foreground text-xs">
											{milestone.description}
										</p>
									)}
								</div>
							</div>
							<span className="font-medium text-sm">
								${milestone.amount.toLocaleString()}
							</span>
						</div>
					))}
			</div>
			<div className="flex justify-between border-t pt-1 text-sm">
				<span className="text-muted-foreground">Total</span>
				<span className="font-semibold">
					${milestoneTotal.toLocaleString()}
				</span>
			</div>
		</div>
	);
}

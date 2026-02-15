"use client";

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import MilestoneList from "@/components/milestones/MilestoneList";
import type { SubcontractorMilestonesCardProps } from "./types";

/**
 * Payment milestones card for subcontractor job detail.
 * Subcontractor can mark milestones complete; builder has 48 hours to approve.
 */
export function SubcontractorMilestonesCard({
	milestones,
	processingMilestone,
	onMarkComplete,
}: SubcontractorMilestonesCardProps) {
	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">Payment Milestones</CardTitle>
				<CardDescription>
					Mark milestones complete as you finish the work. Builder has
					48 hours to approve.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<MilestoneList
					milestones={milestones}
					userType="subcontractor"
					onMarkComplete={onMarkComplete}
					loading={processingMilestone}
				/>
			</CardContent>
		</Card>
	);
}

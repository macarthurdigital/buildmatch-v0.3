"use client";

import { AlertTriangle, DollarSign } from "lucide-react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface PendingApprovalsBannerProps {
	pendingTimeLogsCount: number;
	pendingMilestonesCount: number;
	pendingTimeLogsAmount: number;
	pendingMilestonesAmount: number;
	pendingJobIds: string[];
	overdueTimeLogsCount?: number;
	overdueMilestonesCount?: number;
}

export function PendingApprovalsBanner({
	pendingTimeLogsCount,
	pendingMilestonesCount,
	pendingTimeLogsAmount,
	pendingMilestonesAmount,
	pendingJobIds,
	overdueTimeLogsCount = 0,
	overdueMilestonesCount = 0,
}: PendingApprovalsBannerProps) {
	const router = useRouter();
	const total = pendingTimeLogsCount + pendingMilestonesCount;
	const totalAmount = pendingTimeLogsAmount + pendingMilestonesAmount;
	const totalOverdue = overdueTimeLogsCount + overdueMilestonesCount;

	if (total === 0) return null;

	const items = [];
	if (pendingTimeLogsCount > 0) {
		items.push(
			`${pendingTimeLogsCount} timesheet${pendingTimeLogsCount > 1 ? "s" : ""}`,
		);
	}
	if (pendingMilestonesCount > 0) {
		items.push(
			`${pendingMilestonesCount} milestone${pendingMilestonesCount > 1 ? "s" : ""}`,
		);
	}

	const overdueItems = [];
	if (overdueTimeLogsCount > 0) {
		overdueItems.push(
			`${overdueTimeLogsCount} timesheet${overdueTimeLogsCount > 1 ? "s" : ""}`,
		);
	}
	if (overdueMilestonesCount > 0) {
		overdueItems.push(
			`${overdueMilestonesCount} milestone${overdueMilestonesCount > 1 ? "s" : ""}`,
		);
	}

	const handleReviewClick = () => {
		if (pendingJobIds.length === 1) {
			router.push(`/builder/jobs/${pendingJobIds[0]}`);
		} else {
			router.push("/builder/jobs");
		}
	};

	const isOverdue = totalOverdue > 0;

	return (
		<Alert
			variant={isOverdue ? "destructive" : undefined}
			className={
				isOverdue
					? "mb-4"
					: "mb-4 border-amber-500/50 bg-amber-50 dark:bg-amber-900/20"
			}
		>
			{isOverdue ? (
				<AlertTriangle className="h-4 w-4" />
			) : (
				<DollarSign className="h-4 w-4 text-amber-600" />
			)}
			<AlertTitle
				className={isOverdue ? undefined : "text-amber-800 dark:text-amber-200"}
			>
				{isOverdue ? "Overdue Payments" : "Pending Approvals"}
			</AlertTitle>
			<AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
				<div
					className={
						isOverdue ? undefined : "text-amber-700 dark:text-amber-300"
					}
				>
					{isOverdue ? (
						<>
							<span>
								{overdueItems.join(" and ")} overdue (past 7-day deadline). Your
								"Pays on Time" rating is being affected. Approve now to prevent
								further impact.
							</span>
							{total > totalOverdue && (
								<span className="mt-1 block text-sm opacity-80">
									Plus {total - totalOverdue} more pending approval
									{total - totalOverdue > 1 ? "s" : ""}.
								</span>
							)}
						</>
					) : (
						<span>
							You have {items.join(" and ")} awaiting your approval
							{totalAmount > 0 && ` ($${totalAmount.toLocaleString()} total)`}.
						</span>
					)}
				</div>
				<Button
					variant="outline"
					size="sm"
					className={
						isOverdue
							? undefined
							: "border-amber-500 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/40"
					}
					onClick={handleReviewClick}
				>
					{isOverdue ? "Approve Now" : "Review Now"}
				</Button>
			</AlertDescription>
		</Alert>
	);
}

"use client";

import { differenceInDays, formatDistanceToNow } from "date-fns";
import { CheckCircle, DollarSign, Loader2 } from "lucide-react";
import { useState } from "react";
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { JobMilestone } from "./MilestoneList";

interface MilestoneApprovalDialogProps {
	milestone: JobMilestone | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onConfirm: (milestone: JobMilestone) => Promise<void>;
}

export default function MilestoneApprovalDialog({
	milestone,
	open,
	onOpenChange,
	onConfirm,
}: MilestoneApprovalDialogProps) {
	const [submitting, setSubmitting] = useState(false);

	const handleConfirm = async () => {
		if (!milestone) return;

		setSubmitting(true);
		try {
			await onConfirm(milestone);
			onOpenChange(false);
		} catch (error) {
			// Error handling done in parent
		} finally {
			setSubmitting(false);
		}
	};

	// Calculate time info for display
	const getTimeInfo = () => {
		if (!milestone?.requested_at) return null;

		const requestedDate = new Date(milestone.requested_at);
		const daysPending = differenceInDays(new Date(), requestedDate);

		return {
			requestedAgo: formatDistanceToNow(requestedDate, { addSuffix: true }),
			daysPending,
			daysLeft: Math.max(0, 7 - daysPending),
			isOverdue: daysPending >= 7,
		};
	};

	const timeInfo = getTimeInfo();

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent className="max-w-md">
				<AlertDialogHeader>
					<AlertDialogTitle className="flex items-center gap-2">
						<CheckCircle className="h-5 w-5 text-primary" />
						Approve & Pay Milestone
					</AlertDialogTitle>
					<AlertDialogDescription asChild>
						<div className="space-y-4 text-left">
							<div className="rounded-lg bg-muted/50 p-4">
								<div className="flex items-center justify-between">
									<span className="font-medium text-foreground">
										{milestone?.title}
									</span>
									<span className="font-bold text-lg text-primary">
										${milestone?.amount.toLocaleString()}
									</span>
								</div>
								{milestone?.description && (
									<p className="mt-1 text-muted-foreground text-sm">
										{milestone.description}
									</p>
								)}
								{timeInfo && (
									<p className="mt-2 text-muted-foreground text-xs">
										Submitted {timeInfo.requestedAgo}
									</p>
								)}
							</div>

							<div className="flex items-start gap-3 rounded-lg bg-primary/10 p-3">
								<DollarSign className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
								<div>
									<p className="font-medium text-foreground text-sm">
										Payment confirmation
									</p>
									<p className="mt-0.5 text-muted-foreground text-xs">
										Clicking confirm will approve the work and release $
										{milestone?.amount.toLocaleString()} to the subcontractor.
									</p>
								</div>
							</div>
						</div>
					</AlertDialogDescription>
				</AlertDialogHeader>

				<AlertDialogFooter className="gap-2 sm:gap-0">
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={submitting}
					>
						Cancel
					</Button>
					<Button onClick={handleConfirm} disabled={submitting}>
						{submitting ? (
							<>
								<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								Processing...
							</>
						) : (
							<>
								<CheckCircle className="mr-2 h-4 w-4" />
								Confirm & Pay ${milestone?.amount.toLocaleString()}
							</>
						)}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

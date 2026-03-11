"use client";

import { AlertCircle, Flag } from "lucide-react";
import { useState } from "react";
import { DisputeDialog } from "@/components/trust-safety/DisputeDialog";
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

interface MilestoneDisputeDialogProps {
	milestone: JobMilestone | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	jobId: string;
	jobTitle: string;
	reporterId: string;
	reportedPartyId?: string;
	reportedPartyName?: string;
	onSuccess?: () => void;
}

export default function MilestoneDisputeDialog({
	milestone,
	open,
	onOpenChange,
	jobId,
	jobTitle,
	reporterId,
	reportedPartyId,
	reportedPartyName,
	onSuccess,
}: MilestoneDisputeDialogProps) {
	const [showDisputeForm, setShowDisputeForm] = useState(false);

	const handleProceed = () => {
		onOpenChange(false);
		setShowDisputeForm(true);
	};

	const handleDisputeSuccess = () => {
		setShowDisputeForm(false);
		onSuccess?.();
	};

	const handleClose = () => {
		onOpenChange(false);
		setShowDisputeForm(false);
	};

	return (
		<>
			{/* Confirmation Dialog */}
			<AlertDialog open={open} onOpenChange={onOpenChange}>
				<AlertDialogContent className="max-w-md">
					<AlertDialogHeader>
						<AlertDialogTitle className="flex items-center gap-2">
							<AlertCircle className="h-5 w-5 text-orange-500" />
							Raise a Dispute?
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
								</div>

								<div className="space-y-3">
									<div className="flex items-start gap-3 rounded-lg bg-orange-500/10 p-3">
										<Flag className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
										<div>
											<p className="font-medium text-foreground text-sm">
												What happens next?
											</p>
											<p className="mt-0.5 text-muted-foreground text-xs">
												You'll be asked to describe the issue and our dispute
												resolution team will review it within 48 hours.
											</p>
										</div>
									</div>

									<p className="text-muted-foreground text-sm">
										BuildMatch provides a structured, transparent process to
										help resolve milestone disputes fairly, using documented
										evidence from the job.
									</p>

									<p className="text-muted-foreground text-xs">
										Before raising a dispute, consider contacting the
										subcontractor directly to resolve the issue. Disputes should
										be used when direct communication has failed.
									</p>
								</div>
							</div>
						</AlertDialogDescription>
					</AlertDialogHeader>

					<AlertDialogFooter className="gap-2 sm:gap-0">
						<Button variant="outline" onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button
							onClick={handleProceed}
							className="bg-orange-600 hover:bg-orange-700"
						>
							<Flag className="mr-2 h-4 w-4" />
							Continue to Dispute
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* Full Dispute Dialog */}
			<DisputeDialog
				open={showDisputeForm}
				onOpenChange={(isOpen) => {
					setShowDisputeForm(isOpen);
					if (!isOpen) handleClose();
				}}
				jobId={jobId}
				jobTitle={jobTitle}
				reporterId={reporterId}
				reportedPartyId={reportedPartyId}
				reportedPartyName={reportedPartyName}
				reportedPartyRole="subcontractor"
				milestoneId={milestone?.id}
				milestoneTitle={milestone?.title}
				milestoneAmount={milestone?.amount}
				disputeType="fixed"
				onSuccess={handleDisputeSuccess}
			/>
		</>
	);
}

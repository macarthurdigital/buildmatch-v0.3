"use client";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import TimeLogForm from "@/components/time-tracking/TimeLogForm";
import TimeLogList from "@/components/time-tracking/TimeLogList";
import type { SubcontractorTimeLogsSectionProps } from "./types";

/**
 * Time logs and "Finish the job" section for subcontractor hourly jobs.
 * Shows completion request status, mark-complete CTA with confirmation dialog, time log list and form.
 */
export function SubcontractorTimeLogsSection({
	job,
	existingBid,
	timeLogs,
	completionRequest,
	requestingCompletion,
	showCompletionConfirm,
	setShowCompletionConfirm,
	onRequestCompletion,
	onSubmitTimeLog,
	submittingTimeLog,
}: SubcontractorTimeLogsSectionProps) {
	const hourlyRate = existingBid?.hourly_rate;
	if (!hourlyRate) return null;

	return (
		<>
			{job.status === "in_progress" && (
				<Card>
					<CardHeader>
						<CardTitle className="text-lg">
							Finish the job
						</CardTitle>
						<CardDescription>
							When the work is finished, mark the job complete so
							the builder can approve any final timesheets and close
							it out.
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<div className="text-muted-foreground text-sm">
							{completionRequest?.status === "approved"
								? "Approved by builder."
								: completionRequest?.status === "requested"
									? "Waiting for builder approval."
									: "Not marked complete yet."}
						</div>
						<Button
							onClick={() => setShowCompletionConfirm(true)}
							disabled={
								requestingCompletion ||
								completionRequest?.status === "requested" ||
								completionRequest?.status === "approved"
							}
						>
							{completionRequest?.status === "requested"
								? "Sent"
								: requestingCompletion
									? "Sending…"
									: "Mark job complete"}
						</Button>
						<AlertDialog
							open={showCompletionConfirm}
							onOpenChange={setShowCompletionConfirm}
						>
							<AlertDialogContent>
								<AlertDialogHeader>
									<AlertDialogTitle>
										Mark Job Complete?
									</AlertDialogTitle>
									<AlertDialogDescription>
										This will notify the builder that all work is
										finished. They will review any final timesheets
										and close out the job. This action cannot be
										undone.
									</AlertDialogDescription>
								</AlertDialogHeader>
								<AlertDialogFooter>
									<AlertDialogCancel>Cancel</AlertDialogCancel>
									<AlertDialogAction
										onClick={onRequestCompletion}
										disabled={requestingCompletion}
									>
										{requestingCompletion
											? "Sending…"
											: "Confirm"}
									</AlertDialogAction>
								</AlertDialogFooter>
							</AlertDialogContent>
						</AlertDialog>
					</CardContent>
				</Card>
			)}

			<TimeLogList
				logs={timeLogs}
				hourlyRate={hourlyRate}
				userType="subcontractor"
				marginPercent={
					existingBid?.pricing_type === "cost_plus"
						? (existingBid?.margin_percent ?? null)
						: null
				}
			/>
			<TimeLogForm
				hourlyRate={hourlyRate}
				marginPercent={
					existingBid?.pricing_type === "cost_plus"
						? (existingBid?.margin_percent ?? null)
						: null
				}
				onSubmit={onSubmitTimeLog}
				loading={submittingTimeLog}
			/>
		</>
	);
}

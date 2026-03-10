"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { TimeLog } from "./TimeLogList";

const REJECTION_REASONS = [
	{ value: "incorrect_hours", label: "Incorrect hours logged", outcome: "Please resubmit with correct hours." },
	{ value: "incorrect_rate", label: "Incorrect rate applied", outcome: "Please resubmit with the agreed rate." },
	{ value: "work_not_completed", label: "Work not completed as described", outcome: "Resubmit once work is verified on site." },
	{ value: "missing_timesheet", label: "Missing or invalid timesheet", outcome: "Please attach a valid timesheet document." },
	{ value: "wrong_date", label: "Wrong date or duplicate entry", outcome: "Check date and resubmit if needed." },
	{ value: "not_authorised", label: "Work not authorised", outcome: "Contact the builder before resubmitting." },
	{ value: "duplicate_entry", label: "Duplicate entry", outcome: "This entry duplicates an existing one. Resubmit only if different." },
	{ value: "dispute", label: "Dispute – need to discuss", outcome: "See notes below for details." },
	{ value: "other", label: "Other", outcome: "See notes below for details." },
] as const;

export const REJECTION_REASON_LABELS: Record<string, string> = Object.fromEntries(
	REJECTION_REASONS.map((r) => [r.value, r.label]),
);

interface TimeLogRejectDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	log: TimeLog | null;
	onConfirm: (rejection_reason: string, rejection_notes: string) => Promise<void>;
	loading?: boolean;
}

export function TimeLogRejectDialog({
	open,
	onOpenChange,
	log,
	onConfirm,
	loading = false,
}: TimeLogRejectDialogProps) {
	const [reason, setReason] = useState("");
	const [notes, setNotes] = useState("");

	useEffect(() => {
		if (!open) {
			setReason("");
			setNotes("");
		}
	}, [open]);

	function handleClose(nextOpen: boolean) {
		if (!nextOpen) onOpenChange(false);
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!log) return;
		await onConfirm(reason, notes);
		handleClose(false);
	}

	const selectedReason = REJECTION_REASONS.find((r) => r.value === reason);
	const notesRequired = reason === "other";
	const canSubmit = reason.trim() !== "" && (!notesRequired || notes.trim() !== "") && !loading;

	if (!log) return null;

	return (
		<Dialog open={open} onOpenChange={handleClose}>
			<DialogContent className="sm:max-w-[480px]">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<AlertTriangle className="h-5 w-5 text-destructive" />
						Reject Timesheet
					</DialogTitle>
					<DialogDescription>
						The subcontractor will be notified with your reason and can resubmit a corrected entry.
					</DialogDescription>
				</DialogHeader>
				<p className="text-muted-foreground text-sm">
					{log.workers_count > 1
						? `${log.workers_count} workers • ${log.hours_worked} hrs`
						: `${log.hours_worked} hours`}{" "}
					on {new Date(log.work_date).toLocaleDateString()}
				</p>
				<form onSubmit={handleSubmit} className="space-y-4 pt-2">
					<div className="space-y-2">
						<Label htmlFor="rejection_reason">
							Reason for Rejection <span className="text-destructive">*</span>
						</Label>
						<Select value={reason} onValueChange={setReason}>
							<SelectTrigger id="rejection_reason">
								<SelectValue placeholder="Select a reason..." />
							</SelectTrigger>
							<SelectContent>
								{REJECTION_REASONS.map((r) => (
									<SelectItem key={r.value} value={r.value}>
										{r.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					{selectedReason && (
						<div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
							<p className="mb-1 font-medium text-amber-800 dark:text-amber-200">
								Outcome for subcontractor:
							</p>
							<p className="text-amber-700 dark:text-amber-300">{selectedReason.outcome}</p>
						</div>
					)}
					<div className="space-y-2">
						<Label htmlFor="rejection_notes">
							Additional Notes {notesRequired && <span className="text-destructive">*</span>}
						</Label>
						<Textarea
							id="rejection_notes"
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							placeholder="Provide additional context for the subcontractor..."
							rows={3}
							className="resize-none"
						/>
					</div>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={() => handleClose(false)}>
							Cancel
						</Button>
						<Button type="submit" variant="destructive" disabled={!canSubmit}>
							{loading ? "Rejecting..." : "Reject Timesheet"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

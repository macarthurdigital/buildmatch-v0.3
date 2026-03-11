"use client";

import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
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
	{
		value: "incorrect_hours",
		label: "Incorrect hours logged",
		outcome: "Please resubmit with correct hours.",
	},
	{
		value: "incorrect_rate",
		label: "Incorrect rate applied",
		outcome: "Please resubmit with the agreed rate.",
	},
	{
		value: "work_not_completed",
		label: "Work not completed as described",
		outcome: "Resubmit once work is verified on site.",
	},
	{
		value: "missing_timesheet",
		label: "Missing or invalid timesheet",
		outcome: "Please attach a valid timesheet document.",
	},
	{
		value: "wrong_date",
		label: "Wrong date or duplicate entry",
		outcome: "Check date and resubmit if needed.",
	},
	{
		value: "not_authorised",
		label: "Work not authorised",
		outcome: "Contact the builder before resubmitting.",
	},
	{ value: "other", label: "Other", outcome: "See notes below for details." },
] as const;

interface TimeLogRejectDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	log: TimeLog | null;
	onConfirm: (log: TimeLog, reason: string, notes: string) => Promise<void>;
	loading?: boolean;
}

export default function TimeLogRejectDialog({
	open,
	onOpenChange,
	log,
	onConfirm,
	loading = false,
}: TimeLogRejectDialogProps) {
	const [reason, setReason] = useState("");
	const [notes, setNotes] = useState("");

	const selectedReason = REJECTION_REASONS.find((r) => r.value === reason);

	const handleConfirm = async () => {
		if (!log || !reason) return;
		await onConfirm(log, reason, notes);
		setReason("");
		setNotes("");
		onOpenChange(false);
	};

	const handleOpenChange = (open: boolean) => {
		if (!open) {
			setReason("");
			setNotes("");
		}
		onOpenChange(open);
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className="sm:max-w-[480px]">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<AlertTriangle className="h-5 w-5 text-destructive" />
						Reject Timesheet
					</DialogTitle>
					<DialogDescription>
						The subcontractor will be notified with your reason and can resubmit
						a corrected entry.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-2">
					<div className="space-y-2">
						<Label>
							Reason for Rejection <span className="text-destructive">*</span>
						</Label>
						<Select value={reason} onValueChange={setReason}>
							<SelectTrigger>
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
							<p className="text-amber-700 dark:text-amber-300">
								{selectedReason.outcome}
							</p>
						</div>
					)}

					<div className="space-y-2">
						<Label htmlFor="rejection-notes">
							Additional Notes{" "}
							{reason === "other" && (
								<span className="text-destructive">*</span>
							)}
						</Label>
						<Textarea
							id="rejection-notes"
							placeholder="Provide additional context for the subcontractor..."
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							rows={3}
						/>
					</div>
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={() => handleOpenChange(false)}>
						Cancel
					</Button>
					<Button
						variant="destructive"
						onClick={handleConfirm}
						disabled={
							loading || !reason || (reason === "other" && !notes.trim())
						}
					>
						{loading ? "Rejecting..." : "Reject Timesheet"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

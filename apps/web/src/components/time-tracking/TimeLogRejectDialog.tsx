"use client";

import { useEffect, useState } from "react";
import {
	Dialog,
	DialogContent,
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
	{ value: "incorrect_hours", label: "Incorrect hours logged" },
	{ value: "missing_timesheet", label: "Missing or invalid timesheet" },
	{ value: "work_not_completed", label: "Work not completed as described" },
	{ value: "duplicate_entry", label: "Duplicate entry" },
	{ value: "dispute", label: "Dispute – need to discuss" },
	{ value: "other", label: "Other (add details below)" },
];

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

	if (!log) return null;

	return (
		<Dialog open={open} onOpenChange={handleClose}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Reject timesheet</DialogTitle>
				</DialogHeader>
				<p className="text-muted-foreground text-sm">
					{log.workers_count > 1
						? `${log.workers_count} workers • ${log.hours_worked} hrs`
						: `${log.hours_worked} hours`}{" "}
					on {new Date(log.work_date).toLocaleDateString()}
				</p>
				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="space-y-2">
						<Label htmlFor="rejection_reason">Reason</Label>
						<Select value={reason} onValueChange={setReason}>
							<SelectTrigger id="rejection_reason">
								<SelectValue placeholder="Select a reason" />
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
					<div className="space-y-2">
						<Label htmlFor="rejection_notes">Notes (optional)</Label>
						<Textarea
							id="rejection_notes"
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							placeholder="Add details for the subcontractor..."
							rows={3}
							className="resize-none"
						/>
					</div>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => handleClose(false)}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							variant="destructive"
							disabled={!reason.trim() || loading}
						>
							{loading ? "Rejecting…" : "Reject"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

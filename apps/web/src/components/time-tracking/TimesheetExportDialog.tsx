"use client";

import { useState, useEffect } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export interface TimesheetExportDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	defaultDateFrom: string;
	defaultDateTo: string;
	onExport: (
		dateFrom: string,
		dateTo: string
	) => Promise<{ pdfUrl: string; pdfName: string }>;
	title?: string;
}

export function TimesheetExportDialog({
	open,
	onOpenChange,
	defaultDateFrom,
	defaultDateTo,
	onExport,
	title = "Export for client",
}: TimesheetExportDialogProps) {
	const [dateFrom, setDateFrom] = useState(defaultDateFrom);
	const [dateTo, setDateTo] = useState(defaultDateTo);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (open) {
			setDateFrom(defaultDateFrom);
			setDateTo(defaultDateTo);
		}
	}, [open, defaultDateFrom, defaultDateTo]);

	const handleExport = async () => {
		if (!dateFrom || !dateTo) {
			toast.error("Please select both start and end dates.");
			return;
		}
		if (dateFrom > dateTo) {
			toast.error("Start date must be before or equal to end date.");
			return;
		}
		setLoading(true);
		try {
			const { pdfUrl, pdfName } = await onExport(dateFrom, dateTo);
			onOpenChange(false);
			window.open(pdfUrl, "_blank");
			toast.success(`Downloaded ${pdfName}`);
		} catch (err) {
			const message = err instanceof Error ? err.message : "Export failed";
			toast.error(message);
		} finally {
			setLoading(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
				</DialogHeader>
				<p className="text-muted-foreground text-sm">
					Generate a PDF with the timesheet summary and attached receipts for the
					selected period.
				</p>
				<div className="grid gap-4 py-2">
					<div className="grid gap-2">
						<Label htmlFor="timesheet-export-from">From date</Label>
						<Input
							id="timesheet-export-from"
							type="date"
							value={dateFrom}
							onChange={(e) => setDateFrom(e.target.value)}
							disabled={loading}
						/>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="timesheet-export-to">To date</Label>
						<Input
							id="timesheet-export-to"
							type="date"
							value={dateTo}
							onChange={(e) => setDateTo(e.target.value)}
							disabled={loading}
						/>
					</div>
				</div>
				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={loading}
					>
						Cancel
					</Button>
					<Button onClick={handleExport} disabled={loading}>
						{loading ? (
							<>
								<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								Generating…
							</>
						) : (
							<>
								<Download className="mr-2 h-4 w-4" />
								Generate PDF
							</>
						)}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

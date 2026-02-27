"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Calendar, Plus, Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { ExternalTimeLog } from "@/lib/types";
import {
	useCreateExternalTimeLog,
	useUpdateExternalTimeLog,
	useDeleteExternalTimeLog,
} from "@/hooks/useExternalJobs";
import { toast } from "sonner";

interface ExternalTimesheetsTabProps {
	jobId: string;
	timeLogs: ExternalTimeLog[];
}

export function ExternalTimesheetsTab({
	jobId,
	timeLogs,
}: ExternalTimesheetsTabProps) {
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingLog, setEditingLog] = useState<ExternalTimeLog | null>(null);
	const [workDate, setWorkDate] = useState("");
	const [hoursWorked, setHoursWorked] = useState("");
	const [workersCount, setWorkersCount] = useState("1");
	const [totalAmount, setTotalAmount] = useState("");
	const [description, setDescription] = useState("");

	const createLog = useCreateExternalTimeLog(jobId, {
		onSuccess: () => {
			toast.success("Time log added");
			setDialogOpen(false);
			resetForm();
		},
		onError: (e) => toast.error(e.message),
	});
	const updateLog = useUpdateExternalTimeLog(
		jobId,
		editingLog?.id ?? "",
		{
			onSuccess: () => {
				toast.success("Time log updated");
				setEditingLog(null);
				resetForm();
			},
			onError: (e) => toast.error(e.message),
		},
	);
	const deleteLog = useDeleteExternalTimeLog(jobId, {
		onSuccess: () => toast.success("Time log deleted"),
		onError: (e) => toast.error(e.message),
	});

	function resetForm() {
		setWorkDate("");
		setHoursWorked("");
		setWorkersCount("1");
		setTotalAmount("");
		setDescription("");
	}

	function openEdit(log: ExternalTimeLog) {
		setEditingLog(log);
		setWorkDate(log.work_date);
		setHoursWorked(String(log.hours_worked));
		setWorkersCount(String(log.workers_count ?? 1));
		setTotalAmount(log.total_amount != null ? String(log.total_amount) : "");
		setDescription(log.description ?? "");
	}

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!workDate.trim()) {
			toast.error("Work date is required");
			return;
		}
		const payload = {
			work_date: workDate,
			hours_worked: hoursWorked ? Number(hoursWorked) : 0,
			workers_count: workersCount ? Number(workersCount) : 1,
			total_amount: totalAmount ? Number(totalAmount) : undefined,
			description: description.trim() || undefined,
		};
		if (editingLog) {
			updateLog.mutate(payload);
		} else {
			createLog.mutate(payload);
		}
	}

	return (
		<>
			<Card>
				<CardContent className="p-6">
					<div className="mb-4 flex items-center justify-between">
						<h3 className="font-semibold text-lg">Time logs</h3>
						<Button
							size="sm"
							className="gap-2"
							onClick={() => {
								setEditingLog(null);
								resetForm();
								setDialogOpen(true);
							}}
						>
							<Plus className="h-4 w-4" /> Add entry
						</Button>
					</div>
					{timeLogs.length === 0 ? (
						<p className="text-muted-foreground py-8 text-center text-sm">
							No time logs yet. Add an entry to track hours and amounts.
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Date</TableHead>
									<TableHead>Hours</TableHead>
									<TableHead>Workers</TableHead>
									<TableHead>Amount</TableHead>
									<TableHead>Description</TableHead>
									<TableHead className="w-[100px]" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{timeLogs.map((log) => (
									<TableRow key={log.id}>
										<TableCell>
											{format(new Date(log.work_date), "dd MMM yyyy")}
										</TableCell>
										<TableCell>{log.hours_worked}</TableCell>
										<TableCell>{log.workers_count ?? 1}</TableCell>
										<TableCell>
											{log.total_amount != null
												? `$${Number(log.total_amount).toLocaleString()}`
												: "—"}
										</TableCell>
										<TableCell className="max-w-[200px] truncate">
											{log.description || "—"}
										</TableCell>
										<TableCell>
											<div className="flex gap-2">
												<Button
													variant="ghost"
													size="icon"
													className="h-8 w-8"
													onClick={() => openEdit(log)}
												>
													<Pencil className="h-4 w-4" />
												</Button>
												<Button
													variant="ghost"
													size="icon"
													className="h-8 w-8 text-destructive hover:text-destructive"
													onClick={() => {
														if (confirm("Delete this time log?")) {
															deleteLog.mutate(log.id);
														}
													}}
												>
													<Trash2 className="h-4 w-4" />
												</Button>
											</div>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<Dialog
				open={dialogOpen || !!editingLog}
				onOpenChange={(open) => {
					if (!open) {
						setDialogOpen(false);
						setEditingLog(null);
						resetForm();
					}
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{editingLog ? "Edit time log" : "Add time log"}
						</DialogTitle>
					</DialogHeader>
					<form onSubmit={handleSubmit} className="space-y-4">
						<div className="space-y-2">
							<Label htmlFor="work_date">Work date *</Label>
							<Input
								id="work_date"
								type="date"
								value={workDate}
								onChange={(e) => setWorkDate(e.target.value)}
								required
							/>
						</div>
						<div className="grid grid-cols-2 gap-4">
							<div className="space-y-2">
								<Label htmlFor="hours_worked">Hours worked</Label>
								<Input
									id="hours_worked"
									type="number"
									min={0}
									step={0.25}
									value={hoursWorked}
									onChange={(e) => setHoursWorked(e.target.value)}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="workers_count">Workers</Label>
								<Input
									id="workers_count"
									type="number"
									min={1}
									value={workersCount}
									onChange={(e) => setWorkersCount(e.target.value)}
								/>
							</div>
						</div>
						<div className="space-y-2">
							<Label htmlFor="total_amount">Total amount ($)</Label>
							<Input
								id="total_amount"
								type="number"
								min={0}
								step={0.01}
								value={totalAmount}
								onChange={(e) => setTotalAmount(e.target.value)}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="description">Description</Label>
							<Input
								id="description"
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Optional"
							/>
						</div>
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => {
									setDialogOpen(false);
									setEditingLog(null);
									resetForm();
								}}
							>
								Cancel
							</Button>
							<Button
								type="submit"
								disabled={createLog.isPending || updateLog.isPending}
							>
								{editingLog
									? updateLog.isPending
										? "Saving…"
										: "Save"
									: createLog.isPending
										? "Adding…"
										: "Add"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}

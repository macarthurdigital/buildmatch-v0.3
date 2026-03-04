"use client";

import { useState, useCallback, useEffect } from "react";
import { format } from "date-fns";
import { ExternalLink, FileText, Plus, Trash2, Pencil, Upload, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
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
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getSignedUrlForPath } from "@/hooks/useSignedUrlCached";
import { getFileTypeDescription, validateFile } from "@/lib/fileValidation";
import type { MaterialItem } from "@/lib/time-log-types";
import type { ExternalTimeLog } from "@/lib/types";
import {
	useCreateExternalTimeLog,
	useUpdateExternalTimeLog,
	useDeleteExternalTimeLog,
} from "@/hooks/useExternalJobs";
import { MaterialItemsField } from "@/components/time-tracking/MaterialItemsField";
import { ReceiptUploadField } from "@/components/time-tracking/ReceiptUploadField";
import { toast } from "sonner";

const BUCKET = "external-job-files";

function parseMaterialItems(raw: unknown): MaterialItem[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.filter(
			(item): item is { description?: string; amount?: number } =>
				item != null && typeof item === "object",
		)
		.map((item) => ({
			description: typeof item.description === "string" ? item.description.trim() : "",
			amount: typeof item.amount === "number" && Number.isFinite(item.amount) ? item.amount : 0,
		}));
}

function StoragePathLink({
	path,
	getSignedUrl,
	label,
}: {
	path: string;
	getSignedUrl: (path: string) => Promise<string>;
	label: string;
}) {
	const [href, setHref] = useState("#");
	useEffect(() => {
		let cancelled = false;
		getSignedUrl(path).then((url) => {
			if (!cancelled) setHref(url);
		});
		return () => {
			cancelled = true;
		};
	}, [path, getSignedUrl]);
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
		>
			{label}
			<ExternalLink className="h-3 w-3" />
		</a>
	);
}

interface ExternalTimesheetsTabProps {
	jobId: string;
	timeLogs: ExternalTimeLog[];
}

export function ExternalTimesheetsTab({
	jobId,
	timeLogs,
}: ExternalTimesheetsTabProps) {
	const { profile } = useAuth();
	const queryClient = useQueryClient();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingLog, setEditingLog] = useState<ExternalTimeLog | null>(null);
	const [workDate, setWorkDate] = useState("");
	const [hoursWorked, setHoursWorked] = useState("");
	const [workersCount, setWorkersCount] = useState("1");
	const [totalAmount, setTotalAmount] = useState("");
	const [description, setDescription] = useState("");
	const [materialItems, setMaterialItems] = useState<MaterialItem[]>([]);
	const [materialsMarginApplied, setMaterialsMarginApplied] = useState("");
	const [timesheetFile, setTimesheetFile] = useState<File | null>(null);
	const [receiptFiles, setReceiptFiles] = useState<File[]>([]);
	const [uploading, setUploading] = useState(false);

	const getSignedUrl = useCallback(
		async (path: string): Promise<string> => {
			return getSignedUrlForPath(queryClient, BUCKET, path, 3600);
		},
		[queryClient],
	);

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
		setMaterialItems([]);
		setMaterialsMarginApplied("");
		setTimesheetFile(null);
		setReceiptFiles([]);
	}

	function openEdit(log: ExternalTimeLog) {
		setEditingLog(log);
		setWorkDate(log.work_date);
		setHoursWorked(String(log.hours_worked));
		setWorkersCount(String(log.workers_count ?? 1));
		setTotalAmount(log.total_amount != null ? String(log.total_amount) : "");
		setDescription(log.description ?? "");
		setMaterialItems(parseMaterialItems(log.material_items));
		setMaterialsMarginApplied(
			log.materials_margin_applied != null ? String(log.materials_margin_applied) : "",
		);
		setTimesheetFile(null);
		setReceiptFiles([]);
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!workDate.trim()) {
			toast.error("Work date is required");
			return;
		}
		if (!profile?.id) {
			toast.error("You must be signed in to add time logs");
			return;
		}

		setUploading(true);
		try {
			let timesheetUrl: string | null = editingLog?.timesheet_url ?? null;
			if (timesheetFile) {
				const ext = timesheetFile.name.split(".").pop() || "";
				const safeName = `${Date.now()}-${timesheetFile.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
				const path = `${profile.id}/${jobId}/timesheets/${safeName}`;
				const { error: uploadError } = await supabase.storage
					.from(BUCKET)
					.upload(path, timesheetFile, { upsert: false });
				if (uploadError) throw uploadError;
				timesheetUrl = path;
			}

			const receiptPaths: string[] = [...(editingLog?.attachment_urls ?? [])];
			for (const file of receiptFiles) {
				const ext = file.name.split(".").pop() || "";
				const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
				const path = `${profile.id}/${jobId}/receipts/${safeName}`;
				const { error: uploadError } = await supabase.storage
					.from(BUCKET)
					.upload(path, file, { upsert: false });
				if (uploadError) throw uploadError;
				receiptPaths.push(path);
			}

			const materialsFiltered = materialItems.filter(
				(m) => m.description.trim() !== "" || m.amount > 0,
			);
			const marginNum =
				materialsMarginApplied.trim() !== ""
					? Number(materialsMarginApplied)
					: undefined;

			const payload = {
				work_date: workDate,
				hours_worked: hoursWorked ? Number(hoursWorked) : 0,
				workers_count: workersCount ? Number(workersCount) : 1,
				total_amount: totalAmount ? Number(totalAmount) : undefined,
				description: description.trim() || undefined,
				material_items: materialsFiltered.length > 0 ? materialsFiltered : undefined,
				materials_margin_applied: marginNum,
				timesheet_url: timesheetUrl ?? undefined,
				attachment_urls: receiptPaths.length > 0 ? receiptPaths : undefined,
			};

			if (editingLog) {
				updateLog.mutate(payload);
			} else {
				createLog.mutate(payload);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Upload failed");
		} finally {
			setUploading(false);
		}
	}

	function materialsSummary(log: ExternalTimeLog): string {
		const items = parseMaterialItems(log.material_items);
		if (items.length === 0) return "—";
		const total = items.reduce((s, m) => s + m.amount, 0);
		const margin = log.materials_margin_applied ?? 0;
		const withMargin = margin ? total * (1 + margin / 100) : total;
		return `${items.length} item(s), $${withMargin.toLocaleString()}`;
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
									<TableHead>Materials</TableHead>
									<TableHead>Description</TableHead>
									<TableHead className="w-[140px]">Files</TableHead>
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
										<TableCell className="max-w-[140px] text-sm">
											{materialsSummary(log)}
										</TableCell>
										<TableCell className="max-w-[200px] truncate text-sm">
											{log.description || "—"}
										</TableCell>
										<TableCell className="space-y-1 text-sm">
											{log.timesheet_url && (
												<div>
													<StoragePathLink
														path={log.timesheet_url}
														getSignedUrl={getSignedUrl}
														label="Timesheet"
													/>
												</div>
											)}
											{log.attachment_urls?.map((path, i) => (
												<div key={path}>
													<StoragePathLink
														path={path}
														getSignedUrl={getSignedUrl}
														label={`Receipt ${i + 1}`}
													/>
												</div>
											))}
											{!log.timesheet_url && (!log.attachment_urls || log.attachment_urls.length === 0) && "—"}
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
				<DialogContent className="max-h-[90vh] overflow-y-auto">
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
								placeholder="Optional"
							/>
						</div>

						<MaterialItemsField
							value={materialItems}
							onChange={setMaterialItems}
							disabled={uploading}
						/>
						<div className="space-y-2">
							<Label htmlFor="materials_margin">Materials margin (%)</Label>
							<Input
								id="materials_margin"
								type="number"
								min={0}
								step={0.5}
								value={materialsMarginApplied}
								onChange={(e) => setMaterialsMarginApplied(e.target.value)}
								placeholder="Optional"
							/>
						</div>

						<div className="space-y-2">
							<Label>Timesheet (optional)</Label>
							{timesheetFile ? (
								<div className="flex items-center gap-2 rounded-lg bg-secondary/50 p-3">
									<FileText className="h-5 w-5 text-primary" />
									<span className="flex-1 truncate text-sm">{timesheetFile.name}</span>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={() => setTimesheetFile(null)}
										disabled={uploading}
									>
										<X className="h-4 w-4" />
									</Button>
								</div>
							) : (
								<div className="rounded-lg border-2 border-dashed p-4 text-center">
									<input
										type="file"
										id="timesheet-file"
										accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
										className="hidden"
										onChange={(e) => {
											const file = e.target.files?.[0];
											if (file) {
												const result = validateFile(file, "documents");
												if (result.valid) setTimesheetFile(file);
												else toast.error(result.error);
											}
										}}
										disabled={uploading}
									/>
									<label htmlFor="timesheet-file" className="cursor-pointer">
										<Upload className="mx-auto mb-1 h-6 w-6 text-muted-foreground" />
										<p className="text-muted-foreground text-sm">Upload timesheet</p>
										<p className="mt-1 text-muted-foreground text-xs">
											{getFileTypeDescription("documents")}
										</p>
									</label>
								</div>
							)}
						</div>

						<ReceiptUploadField
							files={receiptFiles}
							onFilesChange={setReceiptFiles}
							validationCategory="documents"
							disabled={uploading}
							label="Receipts (optional)"
						/>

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
								disabled={
									createLog.isPending || updateLog.isPending || uploading
								}
							>
								{editingLog
									? updateLog.isPending || uploading
										? "Saving…"
										: "Save"
									: createLog.isPending || uploading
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

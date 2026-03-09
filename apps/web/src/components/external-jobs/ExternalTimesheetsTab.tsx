"use client";

import { useState, useCallback, useEffect } from "react";
import { format } from "date-fns";
import {
	Calendar as CalendarIcon,
	CheckCircle2,
	ChevronDown,
	ChevronUp,
	Download,
	ExternalLink,
	FileText,
	Plus,
	Trash2,
	Upload,
	X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getSignedUrlForPath } from "@/hooks/useSignedUrlCached";
import { validateFile } from "@/lib/fileValidation";
import {
	type MaterialItem,
	calculateLabourTotal,
	calculateMaterialSubtotal,
	calculateMaterialsMarginAmount,
	calculateTimeLogTotal,
	calculateWorkerHours,
	parseMaterialItems,
	parseWorkerDetails,
	sanitizeMarginPercent,
} from "@/lib/time-log-types";
import type { ExternalTimeLog } from "@/lib/types";
import {
	externalJobsKeys,
	useCreateExternalTimeLog,
	useUpdateExternalTimeLog,
	useDeleteExternalTimeLog,
} from "@/hooks/useExternalJobs";
import { MaterialItemsField } from "@/components/time-tracking/MaterialItemsField";
import { ReceiptUploadField } from "@/components/time-tracking/ReceiptUploadField";
import { TimesheetExportDialog } from "@/components/time-tracking/TimesheetExportDialog";
import { usePdfDownload } from "@/hooks/usePdfDownload";
import { useAuthHeaders } from "@/hooks/useAuthHeaders";
import { pdfExportStyles } from "@/lib/pdfExport";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const BUCKET = "external-job-files";

interface WorkerEntry {
	id: string;
	name: string;
	rate: string;
	hours: string;
}

interface UploadedReceiptFile {
	file: File;
	path: string;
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
	hourlyRate?: number;
	jobTitle?: string;
	clientName?: string | null;
}

export function ExternalTimesheetsTab({
	jobId,
	timeLogs,
	hourlyRate = 0,
	jobTitle = "External Job",
	clientName,
}: ExternalTimesheetsTabProps) {
	const { profile } = useAuth();
	const queryClient = useQueryClient();
	const { getHeaders } = useAuthHeaders();
	const { downloadPdf, generating } = usePdfDownload();
	const [exportDialogOpen, setExportDialogOpen] = useState(false);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingLog, setEditingLog] = useState<ExternalTimeLog | null>(null);
	const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

	const [entryMode, setEntryMode] = useState<"detailed" | "total">("detailed");
	const [workerEntries, setWorkerEntries] = useState<WorkerEntry[]>([
		{ id: "1", name: "", rate: String(hourlyRate || 0), hours: "" },
	]);
	const [workDate, setWorkDate] = useState<Date>(new Date());
	const [totalAmountOnly, setTotalAmountOnly] = useState("");
	const [description, setDescription] = useState("");
	const [materialItems, setMaterialItems] = useState<MaterialItem[]>([]);
	const [materialsMarginApplied, setMaterialsMarginApplied] = useState("");
	const [timesheetFile, setTimesheetFile] = useState<File | null>(null);
	const [receiptFiles, setReceiptFiles] = useState<File[]>([]);
	const [uploading, setUploading] = useState(false);
	const [calendarOpen, setCalendarOpen] = useState(false);

	const parsedWorkerEntries = workerEntries.map((worker) => ({
		id: worker.id,
		name: worker.name.trim(),
		rate: parseFloat(worker.rate) || 0,
		hours: parseFloat(worker.hours) || 0,
	}));
	const labourTotal = calculateLabourTotal(parsedWorkerEntries);
	const materialsMarginPercent = sanitizeMarginPercent(materialsMarginApplied);
	const materialsSubtotal = calculateMaterialSubtotal(materialItems);
	const materialsMarginAmount = calculateMaterialsMarginAmount(
		materialsSubtotal,
		materialsMarginPercent,
	);
	const detailedTotal = calculateTimeLogTotal({
		labourTotal,
		materialItems,
		materialsMarginApplied: materialsMarginPercent,
	});

	function getDisplayLogAmount(log: ExternalTimeLog): number {
		const workers = parseWorkerDetails(log.worker_details);
		const materials = parseMaterialItems(log.material_items);
		if (workers.length > 0 || materials.length > 0) {
			return calculateTimeLogTotal({
				labourTotal: calculateLabourTotal(workers),
				materialItems: materials,
				materialsMarginApplied: sanitizeMarginPercent(log.materials_margin_applied),
			});
		}
		return typeof log.total_amount === "number" && Number.isFinite(log.total_amount)
			? log.total_amount
			: 0;
	}

	const getSignedUrl = useCallback(
		async (path: string): Promise<string> => {
			return getSignedUrlForPath(queryClient, BUCKET, path, 3600);
		},
		[queryClient],
	);

	const createLog = useCreateExternalTimeLog(jobId);
	const updateLog = useUpdateExternalTimeLog(jobId, editingLog?.id ?? "");
	const deleteLog = useDeleteExternalTimeLog(jobId, {
		onSuccess: () => toast.success("Time log deleted"),
		onError: (e) => toast.error(e.message),
	});

	const handleExportForClient = useCallback(
		async (dateFrom: string, dateTo: string) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`/api/external-jobs/${jobId}/timesheet-export`, {
				method: "POST",
				headers: { "Content-Type": "application/json", ...headers },
				body: JSON.stringify({ dateFrom, dateTo }),
			});
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				throw new Error(data?.error ?? "Export failed");
			}
			return res.json() as Promise<{ pdfUrl: string; pdfName: string }>;
		},
		[jobId, getHeaders]
	);

	function getDefaultDateRange(): { from: string; to: string } {
		if (timeLogs.length === 0) {
			const t = new Date();
			const to = format(t, "yyyy-MM-dd");
			t.setDate(t.getDate() - 30);
			return { from: format(t, "yyyy-MM-dd"), to };
		}
		const dates = timeLogs.map((l) => l.work_date);
		return {
			from: dates.reduce((a, b) => (a < b ? a : b)),
			to: dates.reduce((a, b) => (a > b ? a : b)),
		};
	}

	function resetForm() {
		setEntryMode("detailed");
		setWorkerEntries([
			{ id: String(Date.now()), name: "", rate: String(hourlyRate || 0), hours: "" },
		]);
		setWorkDate(new Date());
		setTotalAmountOnly("");
		setDescription("");
		setMaterialItems([]);
		setMaterialsMarginApplied("");
		setTimesheetFile(null);
		setReceiptFiles([]);
	}

	function openEdit(log: ExternalTimeLog) {
		setEditingLog(log);
		setEntryMode("detailed");
		setWorkDate(new Date(log.work_date));
		setWorkerEntries(
			Array.isArray(log.worker_details) && log.worker_details.length > 0
				? (log.worker_details as { id?: string; name?: string; rate?: number; hours?: number }[]).map(
						(w, i) => ({
							id: w.id ?? String(i),
							name: String(w.name ?? ""),
							rate: String(w.rate ?? hourlyRate),
							hours: String(w.hours ?? ""),
						}),
					)
				: [{ id: String(Date.now()), name: "", rate: String(hourlyRate || 0), hours: "" }],
		);
		setTotalAmountOnly("");
		setDescription(log.description ?? "");
		setMaterialItems(parseMaterialItems(log.material_items));
		setMaterialsMarginApplied(
			log.materials_margin_applied != null ? String(log.materials_margin_applied) : "",
		);
		setTimesheetFile(null);
		setReceiptFiles([]);
		setDialogOpen(true);
	}

	function addWorker() {
		if (workerEntries.length >= 10) return;
		setWorkerEntries([
			...workerEntries,
			{
				id: String(Date.now()),
				name: "",
				rate: String(hourlyRate || 0),
				hours: "",
			},
		]);
	}
	function removeWorker(id: string) {
		if (workerEntries.length > 1) setWorkerEntries(workerEntries.filter((w) => w.id !== id));
	}
	function updateWorker(id: string, field: keyof WorkerEntry, value: string) {
		setWorkerEntries(
			workerEntries.map((w) => (w.id === id ? { ...w, [field]: value } : w)),
		);
	}

	const isDetailedValid = () =>
		workerEntries.every(
			(w) => (parseFloat(w.rate) || 0) > 0 && (parseFloat(w.hours) || 0) > 0,
		);

	async function createLinkedReceiptDocuments(
		timeLog: ExternalTimeLog,
		uploadedReceipts: UploadedReceiptFile[],
	) {
		if (uploadedReceipts.length === 0) return;

		const headers = (await getHeaders()) as Record<string, string>;
		const baseName = timeLog.description?.trim()
			? timeLog.description.trim()
			: `Timesheet ${format(new Date(`${timeLog.work_date}T00:00:00`), "dd MMM yyyy")}`;

		try {
			await Promise.all(
				uploadedReceipts.map(async ({ file, path }, index) => {
					const ext = file.name.split(".").pop();
					const res = await fetch(`/api/external-jobs/${jobId}/documents`, {
						method: "POST",
						headers: { "Content-Type": "application/json", ...headers },
						body: JSON.stringify({
							name: `${baseName} - Receipt ${index + 1}${ext ? `.${ext}` : ""}`,
							url: path,
							file_size: file.size,
							file_type: file.type || ext || undefined,
							category: "receipt",
							external_time_log_id: timeLog.id,
						}),
					});
					if (!res.ok) {
						const data = await res.json().catch(() => ({}));
						throw new Error(data?.error ?? "Failed to link receipt");
					}
				}),
			);
		} finally {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: externalJobsKeys.detail(jobId) }),
				queryClient.invalidateQueries({ queryKey: externalJobsKeys.documents(jobId) }),
			]);
		}
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!profile?.id) {
			toast.error("You must be signed in to add time logs");
			return;
		}
		if (entryMode === "detailed" && !isDetailedValid()) {
			toast.error("Enter rate and hours for each worker");
			return;
		}
		if (entryMode === "total" && (parseFloat(totalAmountOnly) || 0) <= 0) {
			toast.error("Enter a total amount");
			return;
		}

		setUploading(true);
		try {
			let timesheetUrl: string | null = editingLog?.timesheet_url ?? null;
			if (timesheetFile) {
				const safeName = `${Date.now()}-${timesheetFile.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
				const path = `${profile.id}/${jobId}/timesheets/${safeName}`;
				const { error: uploadError } = await supabase.storage
					.from(BUCKET)
					.upload(path, timesheetFile, { upsert: false });
				if (uploadError) throw uploadError;
				timesheetUrl = path;
			}

			const uploadedReceipts: UploadedReceiptFile[] = [];
			const receiptPaths: string[] = [...(editingLog?.attachment_urls ?? [])];
			for (const file of receiptFiles) {
				const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
				const path = `${profile.id}/${jobId}/receipts/${safeName}`;
				const { error: uploadError } = await supabase.storage
					.from(BUCKET)
					.upload(path, file, { upsert: false });
				if (uploadError) throw uploadError;
				receiptPaths.push(path);
				uploadedReceipts.push({ file, path });
			}

			const materialsFiltered = materialItems.filter(
				(m) => m.description.trim() !== "" || m.amount > 0,
			);
			const marginNum =
				materialsMarginApplied.trim() !== ""
					? sanitizeMarginPercent(materialsMarginApplied)
					: undefined;

			const hoursWorked =
				entryMode === "detailed"
					? calculateWorkerHours(parsedWorkerEntries)
					: (parseFloat(totalAmountOnly) || 0) / (hourlyRate || 1) || 0;
			const total =
				entryMode === "detailed"
					? calculateTimeLogTotal({
							labourTotal,
							materialItems: materialsFiltered,
							materialsMarginApplied: marginNum ?? 0,
						})
					: parseFloat(totalAmountOnly) || 0;

			const payload = {
				work_date: format(workDate, "yyyy-MM-dd"),
				hours_worked: hoursWorked,
				workers_count: entryMode === "detailed" ? workerEntries.length : 1,
				total_amount: total,
				description: description.trim() || undefined,
				worker_details:
					entryMode === "detailed"
						? parsedWorkerEntries
						: [],
				material_items: materialsFiltered.length > 0 ? materialsFiltered : undefined,
				materials_margin_applied: marginNum,
				timesheet_url: timesheetUrl ?? undefined,
				attachment_urls: receiptPaths.length > 0 ? receiptPaths : undefined,
			};

			const savedLog = editingLog
				? await updateLog.mutateAsync(payload)
				: await createLog.mutateAsync(payload);
			let receiptLinkError: Error | null = null;
			try {
				await createLinkedReceiptDocuments(savedLog, uploadedReceipts);
			} catch (err) {
				receiptLinkError =
					err instanceof Error ? err : new Error("Failed to link receipts");
			}

			if (editingLog) {
				toast.success("Time log updated");
			} else {
				toast.success("Time log added");
			}
			if (receiptLinkError) {
				toast.error(
					`Time log saved, but receipts could not be linked in Documents: ${receiptLinkError.message}`,
				);
			}
			setEditingLog(null);
			setDialogOpen(false);
			resetForm();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Upload failed");
		} finally {
			setUploading(false);
		}
	}

	const totalApproved = timeLogs.reduce((sum, log) => sum + getDisplayLogAmount(log), 0);
	const totalHours = timeLogs.reduce((s, l) => s + l.hours_worked, 0);
	const subcontractorDisplayName = profile?.company_name || profile?.full_name || null;

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<Dialog
				open={dialogOpen || !!editingLog}
				onOpenChange={(open) => {
					setDialogOpen(open);
					if (!open) {
						setEditingLog(null);
						resetForm();
					}
				}}
			>
				<DialogTrigger asChild>
					<Button variant="outline" className="w-full gap-2">
						<Plus className="h-4 w-4" />
						Log Time
					</Button>
				</DialogTrigger>
				<DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>
							{editingLog ? "Edit time log" : "Log Time Worked"}
						</DialogTitle>
						<p className="text-sm text-muted-foreground">
							Default rate: ${hourlyRate}/hr
						</p>
					</DialogHeader>

					<form onSubmit={handleSubmit} className="space-y-4 py-4">
						<div className="space-y-2">
							<Label>Entry Method</Label>
							<RadioGroup
								value={entryMode}
								onValueChange={(v) => setEntryMode(v as "detailed" | "total")}
								className="flex gap-4"
							>
								<div className="flex items-center space-x-2">
									<RadioGroupItem value="detailed" id="ext-detailed" />
									<Label htmlFor="ext-detailed" className="cursor-pointer text-sm">
										Detailed breakdown
									</Label>
								</div>
								<div className="flex items-center space-x-2">
									<RadioGroupItem value="total" id="ext-total" />
									<Label htmlFor="ext-total" className="cursor-pointer text-sm">
										Total value only
									</Label>
								</div>
							</RadioGroup>
						</div>

						<div className="space-y-2">
							<Label>Work Date</Label>
							<Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
								<PopoverTrigger asChild>
									<Button
										variant="outline"
										className={cn(
											"w-full justify-start text-left font-normal",
											!workDate && "text-muted-foreground",
										)}
									>
										<CalendarIcon className="mr-2 h-4 w-4" />
										{workDate ? format(workDate, "EEE, MMM d, yyyy") : "Pick a date"}
									</Button>
								</PopoverTrigger>
								<PopoverContent className="w-auto p-0" align="start">
									<Calendar
										mode="single"
										selected={workDate}
										onSelect={(d) => {
											if (d) setWorkDate(d);
											setCalendarOpen(false);
										}}
										disabled={{ after: new Date() }}
										initialFocus
										className="pointer-events-auto"
									/>
								</PopoverContent>
							</Popover>
						</div>

						{entryMode === "detailed" ? (
							<>
								<div className="space-y-3">
									<div className="flex items-center justify-between">
										<Label>Workers & Hours</Label>
										<Button
											type="button"
											variant="ghost"
											size="sm"
											onClick={addWorker}
											disabled={workerEntries.length >= 10}
											className="text-xs"
										>
											<Plus className="h-3 w-3 mr-1" /> Add Worker
										</Button>
									</div>
									{workerEntries.map((worker, i) => (
										<div
											key={worker.id}
											className="p-2 bg-secondary/30 rounded-lg space-y-2"
										>
											<div className="flex items-center gap-2">
												<Input
													placeholder={`Worker ${i + 1} name`}
													value={worker.name}
													onChange={(e) =>
														updateWorker(worker.id, "name", e.target.value)
													}
													className="h-8 text-sm flex-1"
												/>
												{workerEntries.length > 1 && (
													<Button
														type="button"
														variant="ghost"
														size="sm"
														onClick={() => removeWorker(worker.id)}
														className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
													>
														<Trash2 className="h-4 w-4" />
													</Button>
												)}
											</div>
											<div className="grid grid-cols-2 gap-2">
												<Input
													type="number"
													placeholder="$/hr"
													value={worker.rate}
													onChange={(e) =>
														updateWorker(worker.id, "rate", e.target.value)
													}
													className="h-8 text-sm"
													min={1}
												/>
												<Input
													type="number"
													placeholder="Hours"
													value={worker.hours}
													onChange={(e) =>
														updateWorker(worker.id, "hours", e.target.value)
													}
													className="h-8 text-sm"
													min={0.5}
													step={0.5}
												/>
											</div>
										</div>
									))}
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
										className="h-8 text-sm"
									/>
								</div>

								{isDetailedValid() && (
									<div className="p-3 bg-primary/10 rounded-lg border border-primary/20 text-sm">
										<div className="flex justify-between">
											<span>Labour:</span>
											<span className="font-medium">
												${labourTotal.toLocaleString()}
											</span>
										</div>
										{materialsSubtotal > 0 && (
											<>
												<div className="flex justify-between">
													<span>Materials:</span>
													<span className="font-medium">
														${materialsSubtotal.toLocaleString()}
													</span>
												</div>
												{materialsMarginAmount > 0 && (
													<div className="flex justify-between">
														<span>Margin ({materialsMarginPercent}%):</span>
														<span className="font-medium">
															${materialsMarginAmount.toLocaleString()}
														</span>
													</div>
												)}
											</>
										)}
										<div className="flex justify-between font-bold border-t mt-1 pt-1">
											<span>Total:</span>
											<span>${detailedTotal.toLocaleString()}</span>
										</div>
									</div>
								)}
							</>
						) : (
							<div className="space-y-2">
								<Label>Total Amount ($)</Label>
								<Input
									type="number"
									value={totalAmountOnly}
									onChange={(e) => setTotalAmountOnly(e.target.value)}
									placeholder="0.00"
									min={0.01}
									step={0.01}
								/>
							</div>
						)}

						<div className="space-y-2">
							<Label>Description</Label>
							<Textarea
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Work performed…"
								rows={2}
							/>
						</div>

						<div className="space-y-2">
							<Label>Timesheet / Supporting Doc</Label>
							{timesheetFile ? (
								<div className="flex items-center gap-2 p-2 bg-secondary/50 rounded border text-sm">
									<FileText className="h-4 w-4 text-primary" />
									<span className="truncate flex-1">{timesheetFile.name}</span>
									<button
										type="button"
										onClick={() => setTimesheetFile(null)}
										className="text-muted-foreground hover:text-destructive"
									>
										<X className="h-4 w-4" />
									</button>
								</div>
							) : (
								<label className="flex items-center gap-2 p-3 border border-dashed rounded-lg cursor-pointer text-sm text-muted-foreground hover:border-primary transition-colors">
									<Upload className="h-4 w-4" />
									<span>Upload timesheet (optional)</span>
									<input
										type="file"
										className="hidden"
										accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
										onChange={(e) => {
											const file = e.target.files?.[0];
											if (file) {
												const result = validateFile(file, "documents");
												if (result.valid) setTimesheetFile(file);
												else toast.error(result.error);
											}
											e.target.value = "";
										}}
									/>
								</label>
							)}
						</div>

						<ReceiptUploadField
							files={receiptFiles}
							onFilesChange={setReceiptFiles}
							validationCategory="documents"
							disabled={uploading}
							label="Receipts (optional)"
						/>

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
									uploading ||
									createLog.isPending ||
									updateLog.isPending ||
									(entryMode === "detailed"
										? !isDetailedValid()
										: (parseFloat(totalAmountOnly) || 0) <= 0)
								}
							>
								{editingLog
									? updateLog.isPending || uploading
										? "Saving…"
										: "Save"
									: createLog.isPending || uploading
										? "Saving…"
										: "Save Time Log"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
				<Button
					variant="outline"
					className="gap-2"
					onClick={() =>
						downloadPdf("external-timesheet-pdf", {
							filename: `Timesheet-${(jobTitle || "External-Job").replace(/[^a-zA-Z0-9-]/g, "-")}-${format(new Date(), "yyyy-MM-dd")}.pdf`,
						})
					}
					disabled={generating || timeLogs.length === 0}
				>
					<Download className="h-4 w-4" />
					{generating ? "Generating…" : "Generate timesheet PDF"}
				</Button>
				<Button
					variant="outline"
					className="gap-2"
					onClick={() => setExportDialogOpen(true)}
					disabled={timeLogs.length === 0}
				>
					<Download className="h-4 w-4" />
					Export for client (with receipts)
				</Button>
			</div>

			<TimesheetExportDialog
				open={exportDialogOpen}
				onOpenChange={setExportDialogOpen}
				defaultDateFrom={getDefaultDateRange().from}
				defaultDateTo={getDefaultDateRange().to}
				onExport={handleExportForClient}
				title="Export for client (with receipts)"
			/>

			{/* Hidden printable div for PDF export */}
			<div
				id="external-timesheet-pdf"
				className="p-8"
				style={{ ...pdfExportStyles.hidden, ...pdfExportStyles.root }}
				aria-hidden
			>
				<div className="space-y-6">
					{/* Header */}
					<div>
						<h2 className="text-xl font-bold">Timesheet</h2>
						<p className="font-medium" style={pdfExportStyles.bodyText}>
							{jobTitle}
						</p>
						{subcontractorDisplayName && (
							<p className="text-sm" style={pdfExportStyles.subtleText}>
								Subcontractor: {subcontractorDisplayName}
							</p>
						)}
						{clientName && (
							<p className="text-sm" style={pdfExportStyles.subtleText}>
								Client: {clientName}
							</p>
						)}
						<p className="text-sm" style={pdfExportStyles.mutedText}>
							Generated: {format(new Date(), "dd MMM yyyy")}
						</p>
					</div>

					{/* One card per log entry */}
					{timeLogs.map((log) => {
						const workers = parseWorkerDetails(log.worker_details);
						const materials = parseMaterialItems(log.material_items);
						const logMaterialsMarginPercent = sanitizeMarginPercent(
							log.materials_margin_applied,
						);
						const logMaterialsSubtotal = calculateMaterialSubtotal(materials);
						const logMaterialsMarginAmount = calculateMaterialsMarginAmount(
							logMaterialsSubtotal,
							logMaterialsMarginPercent,
						);
						const displayAmount = getDisplayLogAmount(log);

						return (
							<div
								key={log.id}
								className="border rounded"
								style={pdfExportStyles.panelBorder}
							>
								{/* Entry header row */}
								<div
									className="flex justify-between items-start p-3 border-b"
									style={pdfExportStyles.headerBorder}
								>
									<div>
										<p className="font-semibold text-sm">
											{format(new Date(log.work_date + "T00:00:00"), "dd MMM yyyy")}
										</p>
										{log.description && (
											<p className="text-sm mt-0.5" style={pdfExportStyles.bodyText}>
												{log.description}
											</p>
										)}
										<p className="text-sm mt-0.5" style={pdfExportStyles.mutedText}>
											{(log.workers_count ?? 1) > 1
												? `${log.workers_count} workers · ${log.hours_worked} hrs`
												: `${log.hours_worked} hrs`}
										</p>
									</div>
									<p className="font-bold text-sm">
										${displayAmount.toLocaleString()}
									</p>
								</div>

								{/* Labour breakdown */}
								{workers.length > 0 && (
									<div className="p-3 border-b" style={pdfExportStyles.rowBorder}>
										<p
											className="text-xs font-semibold uppercase tracking-wide mb-1"
											style={pdfExportStyles.mutedText}
										>
											Labour
										</p>
										{workers.map((w, i) => (
											<div key={i} className="flex justify-between text-sm py-0.5">
												<span style={pdfExportStyles.bodyText}>
													{w.name?.trim() || `Worker ${i + 1}`}: {w.hours}hrs × ${w.rate}/hr
												</span>
												<span style={pdfExportStyles.title}>
													${((w.rate ?? 0) * (w.hours ?? 0)).toLocaleString()}
												</span>
											</div>
										))}
									</div>
								)}

								{/* Materials breakdown */}
								{materials.length > 0 && (
									<div className="p-3">
										<p
											className="text-xs font-semibold uppercase tracking-wide mb-1"
											style={pdfExportStyles.mutedText}
										>
											Materials
										</p>
										{materials.map((m, i) => (
											<div key={i} className="flex justify-between text-sm py-0.5">
												<span style={pdfExportStyles.bodyText}>
													{m.description || `Item ${i + 1}`}
												</span>
												<span style={pdfExportStyles.title}>
													${(m.amount ?? 0).toLocaleString()}
												</span>
											</div>
										))}
										{logMaterialsMarginAmount > 0 && (
											<div className="flex justify-between text-sm py-0.5">
												<span style={pdfExportStyles.bodyText}>
													Margin ({logMaterialsMarginPercent}%)
												</span>
												<span style={pdfExportStyles.title}>
													${logMaterialsMarginAmount.toLocaleString()}
												</span>
											</div>
										)}
									</div>
								)}
							</div>
						);
					})}

					{/* Totals */}
					<div className="flex justify-end border-t pt-3" style={pdfExportStyles.panelBorder}>
						<div className="w-48 space-y-1 text-sm">
							<div className="flex justify-between font-medium">
								<span>Total hours:</span>
								<span>{totalHours.toFixed(1)}</span>
							</div>
							<div className="flex justify-between font-bold">
								<span>Total amount:</span>
								<span>${totalApproved.toLocaleString()}</span>
							</div>
						</div>
					</div>
				</div>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<CalendarIcon className="h-5 w-5" />
						Time Logs
					</CardTitle>
					<CardDescription>
						Total: {totalHours.toFixed(1)}hrs (${totalApproved.toLocaleString()}) •{" "}
						{timeLogs.length} entries
					</CardDescription>
				</CardHeader>
				<CardContent>
					{timeLogs.length === 0 ? (
						<p className="text-center text-muted-foreground py-4">
							No time logged yet
						</p>
					) : (
						<div className="space-y-3">
							{timeLogs.map((log) => {
								const workers = parseWorkerDetails(log.worker_details);
								const materials = parseMaterialItems(log.material_items);
								const logMaterialsMarginPercent = sanitizeMarginPercent(
									log.materials_margin_applied,
								);
								const logMaterialsSubtotal = calculateMaterialSubtotal(materials);
								const logMaterialsMarginAmount = calculateMaterialsMarginAmount(
									logMaterialsSubtotal,
									logMaterialsMarginPercent,
								);
								const hasDetails = workers.length > 0 || materials.length > 0;
								const isExpanded = expandedLogId === log.id;
								const displayAmount = getDisplayLogAmount(log);

								return (
									<div key={log.id} className="border rounded-lg overflow-hidden">
										<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3">
											<div className="flex-1">
												<div className="flex items-center gap-2 mb-1 flex-wrap">
													<span className="font-medium">
														{(log.workers_count ?? 1) > 1
															? `${log.workers_count ?? 1} workers • ${log.hours_worked}hrs`
															: `${log.hours_worked} hours`}
													</span>
													<span className="text-muted-foreground">•</span>
													<span className="text-sm text-muted-foreground">
														{format(new Date(log.work_date), "MMM d, yyyy")}
													</span>
													<Badge variant="secondary" className="flex items-center gap-1">
														<CheckCircle2 className="h-3 w-3" />
														Logged
													</Badge>
												</div>
												{log.description && (
													<p className="text-sm text-muted-foreground">
														{log.description}
													</p>
												)}
											</div>
											<div className="flex items-center gap-3">
												<div className="text-right">
													<p className="font-bold text-lg">
														${displayAmount.toLocaleString()}
													</p>
													{hasDetails && (
														<Collapsible
															open={isExpanded}
															onOpenChange={() =>
																setExpandedLogId(isExpanded ? null : log.id)
															}
														>
															<CollapsibleTrigger asChild>
																<Button
																	variant="ghost"
																	size="sm"
																	className="text-xs h-6 px-2"
																>
																	{isExpanded ? (
																		<>
																			Hide{" "}
																			<ChevronUp className="h-3 w-3 ml-1" />
																		</>
																	) : (
																		<>
																			Details{" "}
																			<ChevronDown className="h-3 w-3 ml-1" />
																		</>
																	)}
																</Button>
															</CollapsibleTrigger>
														</Collapsible>
													)}
												</div>
												<Button
													variant="ghost"
													size="sm"
													onClick={() => openEdit(log)}
													className="h-8 w-8 p-0"
												>
													<FileText className="h-4 w-4" />
												</Button>
												<Button
													variant="ghost"
													size="sm"
													onClick={() => {
														if (confirm("Delete this time log?")) {
															deleteLog.mutate(log.id);
														}
													}}
													className="text-muted-foreground hover:text-destructive h-8 w-8 p-0"
												>
													<Trash2 className="h-4 w-4" />
												</Button>
											</div>
										</div>

										{hasDetails && (
											<Collapsible
												open={isExpanded}
												onOpenChange={() =>
													setExpandedLogId(isExpanded ? null : log.id)
												}
											>
												<CollapsibleContent>
													<div className="border-t bg-muted/30 p-3 space-y-3">
														{workers.length > 0 && (
															<div>
																<p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
																	Labour
																</p>
																{workers.map(
																	(
																		w: {
																			name?: string;
																			rate?: number;
																			hours?: number;
																		},
																		i: number,
																	) => (
																		<div
																			key={i}
																			className="flex justify-between text-sm"
																		>
																			<span className="text-muted-foreground">
																				{w.name?.trim() || `Worker ${i + 1}`}: {w.hours}hrs ×
																				${w.rate}/hr
																			</span>
																			<span className="font-medium">
																				$
																				{(
																					(w.rate ?? 0) * (w.hours ?? 0)
																				).toLocaleString()}
																			</span>
																		</div>
																	),
																)}
															</div>
														)}
														{materials.length > 0 && (
															<div>
																<p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
																	Materials
																</p>
																{materials.map(
																	(m, i: number) => (
																		<div
																			key={i}
																			className="flex justify-between text-sm"
																		>
																			<span className="text-muted-foreground">
																				{m.description || `Item ${i + 1}`}
																			</span>
																			<span className="font-medium">
																				${m.amount.toLocaleString()}
																			</span>
																		</div>
																	),
																)}
																{logMaterialsMarginAmount > 0 && (
																	<div className="flex justify-between text-sm">
																		<span className="text-muted-foreground">
																			Margin ({logMaterialsMarginPercent}%)
																		</span>
																		<span className="font-medium">
																			${logMaterialsMarginAmount.toLocaleString()}
																		</span>
																	</div>
																)}
															</div>
														)}
													</div>
												</CollapsibleContent>
											</Collapsible>
										)}
									</div>
								);
							})}
						</div>
					)}
				</CardContent>
			</Card>
		</div>
	);
}

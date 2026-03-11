"use client";

import { format } from "date-fns";
import {
	Calendar as CalendarIcon,
	CheckCircle2,
	ChevronDown,
	ChevronUp,
	Clock,
	FileText,
	Package,
	Plus,
	Trash2,
	Upload,
	X,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import {
	useCreateExternalTimeLog,
	useDeleteExternalTimeLog,
	useExternalJob,
} from "@/hooks/useExternalJobs";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";
import type { ExternalTimeLog } from "@/lib/types";
import { cn } from "@/lib/utils";

interface WorkerEntry {
	id: string;
	name: string;
	rate: string;
	hours: string;
}

interface MaterialLineItem {
	id: string;
	description: string;
	amount: string;
	receipt?: File | null;
}

interface ExternalTimesheetsTabProps {
	externalJobId: string;
	hourlyRate: number;
}

export default function ExternalTimesheetsTab({
	externalJobId,
	hourlyRate,
}: ExternalTimesheetsTabProps) {
	const { profile } = useAuth();
	const { toast } = useToast();
	const { data, isLoading } = useExternalJob(externalJobId);
	const createLog = useCreateExternalTimeLog(externalJobId, {
		onSuccess: () => {
			toast({ title: "Time log saved!" });
			resetForm();
			setOpen(false);
		},
		onError: (err) => {
			toast({
				title: "Error",
				description: err.message,
				variant: "destructive",
			});
		},
	});
	const deleteLogMutation = useDeleteExternalTimeLog(externalJobId, {
		onSuccess: () => toast({ title: "Time log deleted" }),
		onError: (err) =>
			toast({
				title: "Error",
				description: err.message,
				variant: "destructive",
			}),
	});

	const logs: ExternalTimeLog[] = data?.time_logs ?? [];
	const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

	const [open, setOpen] = useState(false);
	const [entryMode, setEntryMode] = useState<"detailed" | "total">("detailed");
	const [workerEntries, setWorkerEntries] = useState<WorkerEntry[]>([
		{ id: "1", name: "", rate: hourlyRate.toString(), hours: "" },
	]);
	const [materialItems, setMaterialItems] = useState<MaterialLineItem[]>([]);
	const [totalAmount, setTotalAmount] = useState("");
	const [workDate, setWorkDate] = useState<Date>(new Date());
	const [description, setDescription] = useState("");
	const [calendarOpen, setCalendarOpen] = useState(false);
	const [timesheetFile, setTimesheetFile] = useState<File | null>(null);

	const resetForm = () => {
		setWorkerEntries([
			{ id: "1", name: "", rate: hourlyRate.toString(), hours: "" },
		]);
		setMaterialItems([]);
		setTotalAmount("");
		setWorkDate(new Date());
		setDescription("");
		setTimesheetFile(null);
		setEntryMode("detailed");
	};

	const addWorker = () => {
		if (workerEntries.length < 10) {
			setWorkerEntries([
				...workerEntries,
				{
					id: Date.now().toString(),
					name: "",
					rate: hourlyRate.toString(),
					hours: "",
				},
			]);
		}
	};
	const removeWorker = (id: string) => {
		if (workerEntries.length > 1)
			setWorkerEntries(workerEntries.filter((w) => w.id !== id));
	};
	const updateWorker = (
		id: string,
		field: "name" | "rate" | "hours",
		value: string,
	) => {
		setWorkerEntries(
			workerEntries.map((w) => (w.id === id ? { ...w, [field]: value } : w)),
		);
	};
	const addMaterialItem = () => {
		setMaterialItems([
			...materialItems,
			{ id: Date.now().toString(), description: "", amount: "", receipt: null },
		]);
	};
	const removeMaterialItem = (id: string) => {
		setMaterialItems(materialItems.filter((m) => m.id !== id));
	};
	const updateMaterialItem = (
		id: string,
		field: "description" | "amount",
		value: string,
	) => {
		setMaterialItems(
			materialItems.map((m) => (m.id === id ? { ...m, [field]: value } : m)),
		);
	};

	const calcLabourTotal = () =>
		workerEntries.reduce(
			(s, w) =>
				s +
				(Number.parseFloat(w.rate) || 0) * (Number.parseFloat(w.hours) || 0),
			0,
		);
	const calcMaterialsTotal = () =>
		materialItems.reduce((s, m) => s + (Number.parseFloat(m.amount) || 0), 0);
	const calcTotalHours = () =>
		workerEntries.reduce((s, w) => s + (Number.parseFloat(w.hours) || 0), 0);
	const isDetailedValid = () =>
		workerEntries.every(
			(w) =>
				(Number.parseFloat(w.rate) || 0) > 0 &&
				(Number.parseFloat(w.hours) || 0) > 0,
		);

	const uploadFile = async (
		file: File,
		prefix: string,
	): Promise<string | null> => {
		if (!profile?.id) return null;
		const path = `${profile.id}/${externalJobId}/${prefix}-${Date.now()}-${file.name}`;
		const { error } = await supabase.storage
			.from("external-job-files")
			.upload(path, file);
		if (error) {
			console.error("Upload error:", error);
			return null;
		}
		const { data: urlData } = supabase.storage
			.from("external-job-files")
			.getPublicUrl(path);
		return urlData.publicUrl;
	};

	const handleSubmit = async () => {
		if (createLog.isPending) return;
		if (entryMode === "detailed" && !isDetailedValid()) return;
		if (entryMode === "total" && (Number.parseFloat(totalAmount) || 0) <= 0)
			return;

		let timesheetUrl: string | null = null;
		if (timesheetFile) {
			timesheetUrl = await uploadFile(timesheetFile, "timesheet");
		}

		const materialData: {
			id: string;
			description: string;
			amount: number;
			receipt_url?: string;
		}[] = [];
		for (const item of materialItems) {
			let receiptUrl: string | undefined;
			if (item.receipt) {
				receiptUrl = (await uploadFile(item.receipt, "receipt")) || undefined;
			}
			materialData.push({
				id: item.id,
				description: item.description,
				amount: Number.parseFloat(item.amount) || 0,
				receipt_url: receiptUrl,
			});
		}

		const hoursWorked =
			entryMode === "detailed"
				? calcTotalHours()
				: (Number.parseFloat(totalAmount) || 0) / hourlyRate;
		const total =
			entryMode === "detailed"
				? calcLabourTotal() + calcMaterialsTotal()
				: Number.parseFloat(totalAmount) || 0;

		createLog.mutate({
			work_date: format(workDate, "yyyy-MM-dd"),
			hours_worked: hoursWorked,
			workers_count: entryMode === "detailed" ? workerEntries.length : 1,
			total_amount: total,
			description: description.trim() || undefined,
			worker_details:
				entryMode === "detailed"
					? workerEntries.map((w) => ({
							id: w.id,
							name: w.name,
							rate: Number.parseFloat(w.rate) || 0,
							hours: Number.parseFloat(w.hours) || 0,
						}))
					: [],
			material_items: materialData.length > 0 ? materialData : [],
			materials_margin_applied: 0,
			timesheet_url: timesheetUrl ?? undefined,
		});
	};

	const deleteLog = (logId: string) => {
		deleteLogMutation.mutate(logId);
	};

	const totalApproved = logs.reduce((s, l) => s + (l.total_amount ?? 0), 0);
	const totalHours = logs.reduce((s, l) => s + l.hours_worked, 0);
	const saving = createLog.isPending;

	if (isLoading) {
		return (
			<div className="space-y-4">
				<div className="h-10 w-full animate-pulse rounded bg-muted" />
				<div className="h-64 animate-pulse rounded bg-muted" />
			</div>
		);
	}

	return (
		<div className="space-y-4">
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogTrigger asChild>
					<Button variant="outline" className="w-full">
						<Plus className="mr-2 h-4 w-4" />
						Log Time
					</Button>
				</DialogTrigger>
				<DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[520px]">
					<DialogHeader>
						<DialogTitle>Log Time Worked</DialogTitle>
						<DialogDescription>
							Enter timesheet details. Default rate: ${hourlyRate}/hr
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-4 py-4">
						<div className="space-y-2">
							<Label>Entry Method</Label>
							<RadioGroup
								value={entryMode}
								onValueChange={(v) => setEntryMode(v as "detailed" | "total")}
								className="flex gap-4"
							>
								<div className="flex items-center space-x-2">
									<RadioGroupItem value="detailed" id="ext-detailed" />
									<Label
										htmlFor="ext-detailed"
										className="cursor-pointer text-sm"
									>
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
										{workDate
											? format(workDate, "EEE, MMM d, yyyy")
											: "Pick a date"}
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
											<Plus className="mr-1 h-3 w-3" /> Add Worker
										</Button>
									</div>
									{workerEntries.map((worker, i) => (
										<div
											key={worker.id}
											className="space-y-2 rounded-lg bg-secondary/30 p-2"
										>
											<div className="flex items-center gap-2">
												<Input
													placeholder={`Worker ${i + 1} name`}
													value={worker.name}
													onChange={(e) =>
														updateWorker(worker.id, "name", e.target.value)
													}
													className="h-8 flex-1 text-sm"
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

								<div className="space-y-3">
									<div className="flex items-center justify-between">
										<div className="flex items-center gap-2">
											<Package className="h-4 w-4 text-muted-foreground" />
											<Label>Materials & Costs</Label>
											<span className="text-muted-foreground text-xs">
												(optional)
											</span>
										</div>
										<Button
											type="button"
											variant="ghost"
											size="sm"
											onClick={addMaterialItem}
											className="text-xs"
										>
											<Plus className="mr-1 h-3 w-3" /> Add Item
										</Button>
									</div>
									{materialItems.map((item) => (
										<div
											key={item.id}
											className="space-y-2 rounded-lg border bg-muted/50 p-3"
										>
											<div className="flex items-center gap-2">
												<Input
													placeholder="e.g. Concrete mix"
													value={item.description}
													onChange={(e) =>
														updateMaterialItem(
															item.id,
															"description",
															e.target.value,
														)
													}
													className="h-8 flex-1 text-sm"
												/>
												<Button
													type="button"
													variant="ghost"
													size="sm"
													onClick={() => removeMaterialItem(item.id)}
													className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
												>
													<Trash2 className="h-4 w-4" />
												</Button>
											</div>
											<div className="grid grid-cols-2 gap-2">
												<Input
													type="number"
													placeholder="Amount ($)"
													value={item.amount}
													onChange={(e) =>
														updateMaterialItem(
															item.id,
															"amount",
															e.target.value,
														)
													}
													className="h-8 text-sm"
													min={0.01}
													step={0.01}
												/>
												<div>
													{item.receipt ? (
														<div className="flex h-8 items-center gap-1 rounded border bg-secondary/50 px-2 text-xs">
															<FileText className="h-3 w-3 shrink-0 text-primary" />
															<span className="flex-1 truncate">
																{item.receipt.name}
															</span>
															<button
																type="button"
																onClick={() =>
																	setMaterialItems(
																		materialItems.map((m) =>
																			m.id === item.id
																				? { ...m, receipt: null }
																				: m,
																		),
																	)
																}
																className="text-muted-foreground hover:text-destructive"
															>
																<X className="h-3 w-3" />
															</button>
														</div>
													) : (
														<label className="flex h-8 cursor-pointer items-center gap-1 rounded border border-dashed px-2 text-muted-foreground text-xs transition-colors hover:border-primary hover:text-primary">
															<Upload className="h-3 w-3" />
															<span>Receipt</span>
															<input
																type="file"
																className="hidden"
																accept=".pdf,.jpg,.jpeg,.png"
																onChange={(e) => {
																	const file = e.target.files?.[0];
																	if (file) {
																		const result = validateFile(
																			file,
																			"documents",
																		);
																		if (result.valid)
																			setMaterialItems(
																				materialItems.map((m) =>
																					m.id === item.id
																						? { ...m, receipt: file }
																						: m,
																				),
																			);
																		else
																			toast({
																				title: "Invalid file",
																				description: result.error,
																				variant: "destructive",
																			});
																	}
																	e.target.value = "";
																}}
															/>
														</label>
													)}
												</div>
											</div>
										</div>
									))}
								</div>

								{isDetailedValid() && (
									<div className="rounded-lg border border-primary/20 bg-primary/10 p-3 text-sm">
										<div className="flex justify-between">
											<span>Labour:</span>
											<span className="font-medium">
												${calcLabourTotal().toLocaleString()}
											</span>
										</div>
										{calcMaterialsTotal() > 0 && (
											<div className="flex justify-between">
												<span>Materials:</span>
												<span className="font-medium">
													${calcMaterialsTotal().toLocaleString()}
												</span>
											</div>
										)}
										<div className="mt-1 flex justify-between border-t pt-1 font-bold">
											<span>Total:</span>
											<span>
												$
												{(
													calcLabourTotal() + calcMaterialsTotal()
												).toLocaleString()}
											</span>
										</div>
									</div>
								)}
							</>
						) : (
							<div className="space-y-2">
								<Label>Total Amount ($)</Label>
								<Input
									type="number"
									value={totalAmount}
									onChange={(e) => setTotalAmount(e.target.value)}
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
								placeholder="Work performed..."
								rows={2}
							/>
						</div>

						<div className="space-y-2">
							<Label>Timesheet / Supporting Doc</Label>
							{timesheetFile ? (
								<div className="flex items-center gap-2 rounded border bg-secondary/50 p-2 text-sm">
									<FileText className="h-4 w-4 text-primary" />
									<span className="flex-1 truncate">{timesheetFile.name}</span>
									<button
										type="button"
										onClick={() => setTimesheetFile(null)}
										className="text-muted-foreground hover:text-destructive"
									>
										<X className="h-4 w-4" />
									</button>
								</div>
							) : (
								<label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed p-3 text-muted-foreground text-sm transition-colors hover:border-primary">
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
												else
													toast({
														title: "Invalid file",
														description: result.error,
														variant: "destructive",
													});
											}
											e.target.value = "";
										}}
									/>
								</label>
							)}
						</div>
					</div>

					<DialogFooter>
						<Button variant="outline" onClick={() => setOpen(false)}>
							Cancel
						</Button>
						<Button
							onClick={handleSubmit}
							disabled={
								saving ||
								(entryMode === "detailed"
									? !isDetailedValid()
									: (Number.parseFloat(totalAmount) || 0) <= 0)
							}
						>
							{saving ? "Saving..." : "Save Time Log"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Clock className="h-5 w-5" />
						Time Logs
					</CardTitle>
					<CardDescription>
						Total: {totalHours.toFixed(1)}hrs (${totalApproved.toLocaleString()}
						) • {logs.length} entries
					</CardDescription>
				</CardHeader>
				<CardContent>
					{logs.length === 0 ? (
						<p className="py-4 text-center text-muted-foreground">
							No time logged yet
						</p>
					) : (
						<div className="space-y-3">
							{logs.map((log) => {
								const workers = Array.isArray(log.worker_details)
									? log.worker_details
									: [];
								const materials = Array.isArray(log.material_items)
									? log.material_items
									: [];
								const hasDetails = workers.length > 0 || materials.length > 0;
								const isExpanded = expandedLogId === log.id;

								return (
									<div
										key={log.id}
										className="overflow-hidden rounded-lg border"
									>
										<div className="flex flex-col justify-between gap-3 p-3 sm:flex-row sm:items-center">
											<div className="flex-1">
												<div className="mb-1 flex flex-wrap items-center gap-2">
													<span className="font-medium">
														{log.workers_count && log.workers_count > 1
															? `${log.workers_count} workers • ${log.hours_worked}hrs`
															: `${log.hours_worked} hours`}
													</span>
													<span className="text-muted-foreground">•</span>
													<span className="text-muted-foreground text-sm">
														{format(new Date(log.work_date), "MMM d, yyyy")}
													</span>
													<Badge
														variant="secondary"
														className="flex items-center gap-1"
													>
														<CheckCircle2 className="h-3 w-3" />
														Logged
													</Badge>
												</div>
												{log.description && (
													<p className="text-muted-foreground text-sm">
														{log.description}
													</p>
												)}
											</div>
											<div className="flex items-center gap-3">
												<div className="text-right">
													<p className="font-bold text-lg">
														${(log.total_amount ?? 0).toLocaleString()}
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
																	className="h-6 px-2 text-xs"
																>
																	{isExpanded ? (
																		<>
																			Hide{" "}
																			<ChevronUp className="ml-1 h-3 w-3" />
																		</>
																	) : (
																		<>
																			Details{" "}
																			<ChevronDown className="ml-1 h-3 w-3" />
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
													onClick={() => deleteLog(log.id)}
													disabled={deleteLogMutation.isPending}
													className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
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
													<div className="space-y-3 border-t bg-muted/30 p-3">
														{workers.length > 0 && (
															<div>
																<p className="mb-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
																	Labour
																</p>
																{workers.map(
																	(
																		w: {
																			id?: string;
																			name?: string;
																			rate?: number;
																			hours?: number;
																		},
																		i: number,
																	) => (
																		<div
																			key={w.id ?? i}
																			className="flex justify-between text-sm"
																		>
																			<span className="text-muted-foreground">
																				{w.name?.trim() || `Worker ${i + 1}`}:{" "}
																				{w.hours}hrs × ${w.rate}/hr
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
																<p className="mb-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
																	Materials
																</p>
																{materials.map(
																	(
																		m: {
																			id?: string;
																			description?: string;
																			amount?: number;
																		},
																		i: number,
																	) => (
																		<div
																			key={m.id ?? i}
																			className="flex justify-between text-sm"
																		>
																			<span className="text-muted-foreground">
																				{m.description || `Item ${i + 1}`}
																			</span>
																			<span className="font-medium">
																				${(m.amount ?? 0).toLocaleString()}
																			</span>
																		</div>
																	),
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

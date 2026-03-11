"use client";

import { format } from "date-fns";
import {
	Calendar as CalendarIcon,
	Clock,
	FileText,
	Info,
	Package,
	Plus,
	Trash2,
	Upload,
	X,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { getCommissionRate } from "@/lib/commission";
import { getFileTypeDescription, validateFile } from "@/lib/fileValidation";
import { cn } from "@/lib/utils";

interface WorkerEntry {
	id: string;
	name: string;
	rate: string;
	hours: string;
}

export interface MaterialLineItem {
	id: string;
	description: string;
	amount: string;
	receipt?: File | null;
}

interface TimeLogFormProps {
	hourlyRate: number;
	marginPercent?: number | null;
	commissionRate?: number | null;
	onSubmit: (data: {
		hours_worked: number;
		workers_count: number;
		work_date: Date;
		description: string;
		timesheet_file?: File;
		attachment_files?: File[];
		total_amount?: number;
		worker_details?: WorkerEntry[];
		material_items?: MaterialLineItem[];
		materials_margin_applied?: boolean;
	}) => Promise<void>;
	loading?: boolean;
}

export default function TimeLogForm({
	hourlyRate,
	marginPercent,
	commissionRate,
	onSubmit,
	loading = false,
}: TimeLogFormProps) {
	const [open, setOpen] = useState(false);
	const [entryMode, setEntryMode] = useState<"detailed" | "total">("detailed");
	const [localSubmitting, setLocalSubmitting] = useState(false);

	// Detailed mode state
	const [workerEntries, setWorkerEntries] = useState<WorkerEntry[]>([
		{ id: "1", name: "", rate: hourlyRate.toString(), hours: "" },
	]);

	// Material line items
	const [materialItems, setMaterialItems] = useState<MaterialLineItem[]>([]);
	const [applyMaterialsMargin, setApplyMaterialsMargin] = useState(true);

	// Total mode state
	const [totalAmount, setTotalAmount] = useState("");

	const [workDate, setWorkDate] = useState<Date>(new Date());
	const [description, setDescription] = useState("");
	const [timesheetFile, setTimesheetFile] = useState<File | null>(null);
	const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
	const [calendarOpen, setCalendarOpen] = useState(false);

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
		if (workerEntries.length > 1) {
			setWorkerEntries(workerEntries.filter((w) => w.id !== id));
		}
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

	const setMaterialReceipt = (id: string, file: File | null) => {
		setMaterialItems(
			materialItems.map((m) => (m.id === id ? { ...m, receipt: file } : m)),
		);
	};

	const calculateDetailedTotal = () => {
		const labourTotal = workerEntries.reduce((sum, worker) => {
			const rate = Number.parseFloat(worker.rate) || 0;
			const hours = Number.parseFloat(worker.hours) || 0;
			return sum + rate * hours;
		}, 0);
		const materialsTotal = materialItems.reduce((sum, m) => {
			return sum + (Number.parseFloat(m.amount) || 0);
		}, 0);
		return labourTotal + materialsTotal;
	};

	const calculateLabourTotal = () => {
		return workerEntries.reduce((sum, worker) => {
			const rate = Number.parseFloat(worker.rate) || 0;
			const hours = Number.parseFloat(worker.hours) || 0;
			return sum + rate * hours;
		}, 0);
	};

	const calculateMaterialsTotal = () => {
		return materialItems.reduce(
			(sum, m) => sum + (Number.parseFloat(m.amount) || 0),
			0,
		);
	};

	const calculateTotalHours = () => {
		return workerEntries.reduce((sum, worker) => {
			return sum + (Number.parseFloat(worker.hours) || 0);
		}, 0);
	};

	const isDetailedValid = () => {
		return workerEntries.every(
			(w) =>
				(Number.parseFloat(w.rate) || 0) > 0 &&
				(Number.parseFloat(w.hours) || 0) > 0,
		);
	};

	const handleSubmit = async () => {
		if (loading || localSubmitting) return;

		if (entryMode === "detailed" && !isDetailedValid()) return;
		if (
			entryMode === "total" &&
			((Number.parseFloat(totalAmount) || 0) <= 0 || !timesheetFile)
		)
			return;

		setLocalSubmitting(true);
		try {
			if (entryMode === "detailed") {
				const totalHours = calculateTotalHours();
				const workersCount = workerEntries.length;
				const totalAmt = calculateDetailedTotal();

				await onSubmit({
					hours_worked: totalHours,
					workers_count: workersCount,
					work_date: workDate,
					description,
					timesheet_file: timesheetFile || undefined,
					attachment_files:
						attachmentFiles.length > 0 ? attachmentFiles : undefined,
					total_amount: totalAmt,
					worker_details: workerEntries,
					material_items: materialItems.length > 0 ? materialItems : undefined,
					materials_margin_applied: applyMaterialsMargin,
				});
			} else {
				const amount = Number.parseFloat(totalAmount) || 0;
				await onSubmit({
					hours_worked: amount / hourlyRate,
					workers_count: 1,
					work_date: workDate,
					description,
					timesheet_file: timesheetFile || undefined,
					attachment_files:
						attachmentFiles.length > 0 ? attachmentFiles : undefined,
					total_amount: amount,
				});
			}

			// Reset form
			setWorkerEntries([
				{ id: "1", name: "", rate: hourlyRate.toString(), hours: "" },
			]);
			setMaterialItems([]);
			setTotalAmount("");
			setWorkDate(new Date());
			setDescription("");
			setTimesheetFile(null);
			setAttachmentFiles([]);
			setEntryMode("detailed");
			setOpen(false);
		} finally {
			setLocalSubmitting(false);
		}
	};

	return (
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
						Enter timesheet details for this period. Default rate: ${hourlyRate}
						/hr
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-4">
					{/* Entry Mode Toggle */}
					<div className="space-y-2">
						<Label>Entry Method</Label>
						<RadioGroup
							value={entryMode}
							onValueChange={(v) => setEntryMode(v as "detailed" | "total")}
							className="flex gap-4"
						>
							<div className="flex items-center space-x-2">
								<RadioGroupItem value="detailed" id="detailed" />
								<Label htmlFor="detailed" className="cursor-pointer text-sm">
									Detailed breakdown
								</Label>
							</div>
							<div className="flex items-center space-x-2">
								<RadioGroupItem value="total" id="total" />
								<Label htmlFor="total" className="cursor-pointer text-sm">
									Total value only
								</Label>
							</div>
						</RadioGroup>
					</div>

					{/* Date Picker */}
					<div className="space-y-2">
						<Label>Work Date / Week</Label>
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
									onSelect={(date) => {
										if (date) setWorkDate(date);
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
							{/* Worker Entries */}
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
										<Plus className="mr-1 h-3 w-3" />
										Add Worker
									</Button>
								</div>

								{workerEntries.map((worker, index) => (
									<div
										key={worker.id}
										className="space-y-2 rounded-lg bg-secondary/30 p-2"
									>
										<div className="flex items-center gap-2">
											<Input
												type="text"
												placeholder={`Worker ${index + 1} name (optional)`}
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
											<div>
												<Input
													type="number"
													placeholder="$/hr"
													value={worker.rate}
													onChange={(e) =>
														updateWorker(worker.id, "rate", e.target.value)
													}
													className="h-8 text-sm"
													min="1"
												/>
											</div>
											<div>
												<Input
													type="number"
													placeholder="Hours"
													value={worker.hours}
													onChange={(e) =>
														updateWorker(worker.id, "hours", e.target.value)
													}
													className="h-8 text-sm"
													min="0.5"
													step="0.5"
												/>
											</div>
										</div>
									</div>
								))}
							</div>

							{/* Materials & Other Costs */}
							<div className="space-y-3">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-2">
										<Package className="h-4 w-4 text-muted-foreground" />
										<Label>Materials & Other Costs</Label>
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
										<Plus className="mr-1 h-3 w-3" />
										Add Item
									</Button>
								</div>

								{materialItems.length === 0 && (
									<p className="text-muted-foreground text-xs italic">
										Add materials, equipment hire, or other reimbursable costs
										with receipts
									</p>
								)}

								{materialItems.map((item, index) => (
									<div
										key={item.id}
										className="space-y-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3"
									>
										<div className="flex items-center gap-2">
											<Input
												type="text"
												placeholder={"e.g. Concrete mix, Scaffolding hire"}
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
													updateMaterialItem(item.id, "amount", e.target.value)
												}
												className="h-8 text-sm"
												min="0.01"
												step="0.01"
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
															onClick={() => setMaterialReceipt(item.id, null)}
															className="text-muted-foreground hover:text-destructive"
														>
															<X className="h-3 w-3" />
														</button>
													</div>
												) : (
													<label className="flex h-8 cursor-pointer items-center gap-1 rounded border border-dashed px-2 text-muted-foreground text-xs transition-colors hover:border-primary hover:text-primary">
														<Upload className="h-3 w-3" />
														<span>Attach receipt</span>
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
																	if (result.valid) {
																		setMaterialReceipt(item.id, file);
																	} else {
																		toast({
																			title: "Invalid file",
																			description: result.error,
																			variant: "destructive",
																		});
																	}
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

							{/* Detailed Total */}
							{isDetailedValid() && (
								<div className="rounded-lg border border-primary/20 bg-primary/10 p-3">
									<div className="space-y-1 text-sm">
										<p className="mb-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
											Labour
										</p>
										{workerEntries.map((worker, index) => {
											const rate = Number.parseFloat(worker.rate) || 0;
											const hours = Number.parseFloat(worker.hours) || 0;
											const displayName =
												worker.name.trim() || `Worker ${index + 1}`;
											return (
												<div
													key={worker.id}
													className="flex justify-between text-muted-foreground"
												>
													<span>
														{displayName}: {hours}hrs × ${rate}/hr
													</span>
													<span>${(rate * hours).toLocaleString()}</span>
												</div>
											);
										})}
										{materialItems.length > 0 &&
											calculateMaterialsTotal() > 0 && (
												<>
													<p className="mt-2 mb-1 font-medium text-muted-foreground text-xs uppercase tracking-wide">
														Materials & Other
													</p>
													{materialItems.map((item) => {
														const amt = Number.parseFloat(item.amount) || 0;
														if (!amt) return null;
														return (
															<div
																key={item.id}
																className="flex justify-between text-muted-foreground"
															>
																<span>{item.description || "Item"}</span>
																<span>${amt.toLocaleString()}</span>
															</div>
														);
													})}
													{marginPercent != null && marginPercent > 0 && (
														<div className="mt-2 flex items-center justify-between border-primary/20 border-t pt-2">
															<div className="flex items-center gap-2">
																<Switch
																	id="materials-margin"
																	checked={applyMaterialsMargin}
																	onCheckedChange={setApplyMaterialsMargin}
																/>
																<Label
																	htmlFor="materials-margin"
																	className="cursor-pointer text-sm"
																>
																	Apply {marginPercent}% margin on materials
																</Label>
															</div>
															{applyMaterialsMargin && (
																<span className="font-medium text-primary/80">
																	+$
																	{(
																		(calculateMaterialsTotal() *
																			marginPercent) /
																		100
																	).toLocaleString(undefined, {
																		minimumFractionDigits: 2,
																		maximumFractionDigits: 2,
																	})}
																</span>
															)}
														</div>
													)}
												</>
											)}
										{(() => {
											const labourTotal = calculateLabourTotal();
											const materialsTotal = calculateMaterialsTotal();
											const materialsMargin =
												marginPercent && applyMaterialsMargin
													? materialsTotal * (marginPercent / 100)
													: 0;
											const grandTotal =
												labourTotal + materialsTotal + materialsMargin;

											// Calculate BuildMatch fee
											const feeRate =
												commissionRate ??
												getCommissionRate({ amountExGst: grandTotal })
													.finalRate;
											const feeAmount = grandTotal * feeRate;

											return (
												<>
													<div className="flex justify-between border-primary/20 border-t pt-1 font-medium text-foreground">
														<span>Total to Builder</span>
														<span>
															$
															{grandTotal.toLocaleString(undefined, {
																minimumFractionDigits: 2,
																maximumFractionDigits: 2,
															})}
														</span>
													</div>
													<div className="mt-2 flex items-start gap-2 rounded border border-amber-500/20 bg-amber-500/10 p-2 text-amber-800 text-xs dark:text-amber-200">
														<Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
														<span>
															BuildMatch platform fee (
															{(feeRate * 100).toFixed(1)}%):{" "}
															<strong>
																$
																{feeAmount.toLocaleString(undefined, {
																	minimumFractionDigits: 2,
																	maximumFractionDigits: 2,
																})}
															</strong>{" "}
															— your net payout:{" "}
															<strong>
																$
																{(grandTotal - feeAmount).toLocaleString(
																	undefined,
																	{
																		minimumFractionDigits: 2,
																		maximumFractionDigits: 2,
																	},
																)}
															</strong>
														</span>
													</div>
												</>
											);
										})()}
									</div>
								</div>
							)}
						</>
					) : (
						<>
							{/* Total Amount Mode */}
							<div className="space-y-2">
								<Label htmlFor="totalAmount">Total Amount ($)</Label>
								<Input
									id="totalAmount"
									type="number"
									placeholder="Enter total amount for this period"
									value={totalAmount}
									onChange={(e) => setTotalAmount(e.target.value)}
									min="1"
								/>
								<p className="text-muted-foreground text-xs">
									Enter the total value and upload your timesheet for
									verification
								</p>
							</div>

							{Number.parseFloat(totalAmount) > 0 && (
								<div className="rounded-lg border border-primary/20 bg-primary/10 p-3">
									<div className="flex justify-between font-medium">
										<span>Total</span>
										<span>
											${Number.parseFloat(totalAmount).toLocaleString()}
										</span>
									</div>
								</div>
							)}
						</>
					)}

					<div className="space-y-2">
						<Label htmlFor="description">Work Description</Label>
						<Textarea
							id="description"
							placeholder="What work was completed?"
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							rows={3}
						/>
					</div>

					<div className="space-y-2">
						<Label>
							Timesheet {entryMode === "total" ? "(required)" : "(optional)"}
						</Label>
						{timesheetFile ? (
							<div className="flex items-center gap-2 rounded-lg bg-secondary/50 p-3">
								<FileText className="h-5 w-5 text-primary" />
								<span className="flex-1 truncate text-sm">
									{timesheetFile.name}
								</span>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => setTimesheetFile(null)}
								>
									<X className="h-4 w-4" />
								</Button>
							</div>
						) : (
							<div className="rounded-lg border-2 border-dashed p-4 text-center">
								<input
									type="file"
									id="timesheet-upload"
									accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
									className="hidden"
									onChange={(e) => {
										const file = e.target.files?.[0];
										if (file) {
											const result = validateFile(file, "documents");
											if (result.valid) {
												setTimesheetFile(file);
											} else {
												toast({
													title: "Invalid file",
													description: result.error,
													variant: "destructive",
												});
											}
										}
									}}
								/>
								<label htmlFor="timesheet-upload" className="cursor-pointer">
									<Upload className="mx-auto mb-1 h-6 w-6 text-muted-foreground" />
									<p className="text-muted-foreground text-sm">
										Upload timesheet
									</p>
									<p className="mt-1 text-muted-foreground text-xs">
										{getFileTypeDescription("documents")}
									</p>
								</label>
							</div>
						)}
					</div>

					{/* Additional attachments (receipts, etc.) */}
					<div className="space-y-2">
						<Label>Additional Receipts & Attachments (optional)</Label>
						{attachmentFiles.length > 0 && (
							<div className="space-y-1">
								{attachmentFiles.map((file, index) => (
									<div
										key={index}
										className="flex items-center gap-2 rounded-lg bg-secondary/50 p-2"
									>
										<FileText className="h-4 w-4 flex-shrink-0 text-primary" />
										<span className="flex-1 truncate text-sm">{file.name}</span>
										<Button
											type="button"
											variant="ghost"
											size="sm"
											className="h-6 w-6 p-0"
											onClick={() =>
												setAttachmentFiles(
													attachmentFiles.filter((_, i) => i !== index),
												)
											}
										>
											<X className="h-3 w-3" />
										</Button>
									</div>
								))}
							</div>
						)}
						{attachmentFiles.length < 5 && (
							<div className="rounded-lg border-2 border-dashed p-3 text-center">
								<input
									type="file"
									id="receipt-upload"
									accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
									className="hidden"
									multiple
									onChange={(e) => {
										const files = Array.from(e.target.files || []);
										const remaining = 5 - attachmentFiles.length;
										const toAdd = files.slice(0, remaining);
										const valid: File[] = [];
										for (const file of toAdd) {
											const result = validateFile(file, "documents");
											if (result.valid) {
												valid.push(file);
											} else {
												toast({
													title: "Invalid file",
													description: result.error,
													variant: "destructive",
												});
											}
										}
										if (valid.length > 0) {
											setAttachmentFiles([...attachmentFiles, ...valid]);
										}
										e.target.value = "";
									}}
								/>
								<label htmlFor="receipt-upload" className="cursor-pointer">
									<Upload className="mx-auto mb-1 h-5 w-5 text-muted-foreground" />
									<p className="text-muted-foreground text-xs">
										Add receipts, invoices, or other docs (max 5)
									</p>
								</label>
							</div>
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
							loading ||
							localSubmitting ||
							(entryMode === "detailed" && !isDetailedValid()) ||
							(entryMode === "total" &&
								((Number.parseFloat(totalAmount) || 0) <= 0 || !timesheetFile))
						}
					>
						{loading || localSubmitting ? "Submitting..." : "Submit Time Log"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

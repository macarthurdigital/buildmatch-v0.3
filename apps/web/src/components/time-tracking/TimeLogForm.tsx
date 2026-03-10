import { format } from "date-fns";
import {
	Calendar as CalendarIcon,
	Clock,
	FileText,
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
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { getFileTypeDescription, validateFile } from "@/lib/fileValidation";
import { cn } from "@/lib/utils";
import { getCommissionRate } from "@/lib/commission";
import type { MaterialItem } from "@/lib/time-log-types";
import {
	calculateMaterialsTotal,
	calculateTimeLogTotal,
	sanitizeMarginPercent,
} from "@/lib/time-log-types";
import { MaterialItemsField } from "./MaterialItemsField";
import { ReceiptUploadField } from "./ReceiptUploadField";

interface WorkerEntry {
	id: string;
	name: string;
	rate: string;
	hours: string;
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
		total_amount?: number;
		worker_details?: WorkerEntry[];
		material_items?: MaterialItem[];
		materials_margin_applied?: number;
		receipt_files?: File[];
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

	// Total mode state
	const [totalAmount, setTotalAmount] = useState("");

	const [workDate, setWorkDate] = useState<Date>(new Date());
	const [description, setDescription] = useState("");
	const [timesheetFile, setTimesheetFile] = useState<File | null>(null);
	const [calendarOpen, setCalendarOpen] = useState(false);
	const [materialItems, setMaterialItems] = useState<MaterialItem[]>([]);
	const [materialsMarginApplied, setMaterialsMarginApplied] = useState("");
	const [receiptFiles, setReceiptFiles] = useState<File[]>([]);

	const addWorker = () => {
		if (workerEntries.length < 10) {
			setWorkerEntries([
				...workerEntries,
				{ id: Date.now().toString(), name: "", rate: hourlyRate.toString(), hours: "" },
			]);
		}
	};

	const removeWorker = (id: string) => {
		if (workerEntries.length > 1) {
			setWorkerEntries(workerEntries.filter((w) => w.id !== id));
		}
	};

	const updateWorker = (id: string, field: "name" | "rate" | "hours", value: string) => {
		setWorkerEntries(
			workerEntries.map((w) => (w.id === id ? { ...w, [field]: value } : w)),
		);
	};

	const calculateDetailedTotal = () => {
		return workerEntries.reduce((sum, worker) => {
			const rate = Number.parseFloat(worker.rate) || 0;
			const hours = Number.parseFloat(worker.hours) || 0;
			return sum + rate * hours;
		}, 0);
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

		// Validate BEFORE we lock the UI
		if (entryMode === "detailed" && !isDetailedValid()) return;
		if (
			entryMode === "total" &&
			((Number.parseFloat(totalAmount) || 0) <= 0 || !timesheetFile)
		)
			return;

		setLocalSubmitting(true);
		try {
			const materialsFiltered = materialItems.filter(
				(m) => m.description.trim() !== "" || m.amount > 0,
			);
			const marginNum =
				materialsMarginApplied.trim() !== ""
					? sanitizeMarginPercent(materialsMarginApplied)
					: undefined;

			if (entryMode === "detailed") {
				const totalHours = calculateTotalHours();
				const workersCount = workerEntries.length;
				const totalAmount = calculateDetailedTotal();

				await onSubmit({
					hours_worked: totalHours, // Total hours across ALL workers
					workers_count: workersCount,
					work_date: workDate,
					description,
					timesheet_file: timesheetFile || undefined,
					total_amount: totalAmount,
					worker_details: workerEntries,
					material_items: materialsFiltered.length > 0 ? materialsFiltered : undefined,
					materials_margin_applied: marginNum,
					receipt_files: receiptFiles.length > 0 ? receiptFiles : undefined,
				});
			} else {
				// Total mode - just upload amount with timesheet
				const amount = Number.parseFloat(totalAmount) || 0;

				await onSubmit({
					hours_worked: amount / hourlyRate, // Estimate hours from amount
					workers_count: 1,
					work_date: workDate,
					description,
					timesheet_file: timesheetFile || undefined,
					total_amount: amount,
					material_items: materialsFiltered.length > 0 ? materialsFiltered : undefined,
					materials_margin_applied: marginNum,
					receipt_files: receiptFiles.length > 0 ? receiptFiles : undefined,
				});
			}

			// Reset form
			setWorkerEntries([{ id: "1", name: "", rate: hourlyRate.toString(), hours: "" }]);
			setTotalAmount("");
			setWorkDate(new Date());
			setDescription("");
			setTimesheetFile(null);
			setMaterialItems([]);
			setMaterialsMarginApplied("");
			setReceiptFiles([]);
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
										className="flex flex-col gap-2 rounded-lg bg-secondary/30 p-2"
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
													className="h-8 w-8 shrink-0 p-0 text-muted-foreground hover:text-destructive"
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
						<div className="flex items-center gap-2">
							<Package className="h-4 w-4 text-muted-foreground" />
							<Label>Materials & Other Costs</Label>
							<span className="text-muted-foreground text-xs">(optional)</span>
						</div>
						<p className="text-muted-foreground text-xs italic">
							Add materials, equipment hire, or other reimbursable costs with receipts.
						</p>
					</div>
					<div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-2">
						<MaterialItemsField
							value={materialItems}
							onChange={setMaterialItems}
							disabled={loading || localSubmitting}
						/>
					</div>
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
							disabled={loading || localSubmitting}
						/>
					</div>

					{/* Combined total: shown after labour + materials so the price reflects everything */}
					{((entryMode === "detailed" && isDetailedValid()) ||
						(entryMode === "total" && Number.parseFloat(totalAmount) > 0)) && (
						<div className="rounded-lg border border-primary/20 bg-primary/10 p-3">
							<div className="space-y-1 text-sm">
								{entryMode === "detailed" &&
									workerEntries.map((worker, index) => {
										const rate = Number.parseFloat(worker.rate) || 0;
										const hours = Number.parseFloat(worker.hours) || 0;
										const displayName = worker.name.trim() || `Worker ${index + 1}`;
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
								{entryMode === "total" && (
									<div className="flex justify-between text-muted-foreground">
										<span>Labour (entered)</span>
										<span>
											${Number.parseFloat(totalAmount).toLocaleString()}
										</span>
									</div>
								)}
								{(materialItems.some((m) => m.amount > 0 || m.description.trim() !== "") ||
									sanitizeMarginPercent(materialsMarginApplied) > 0) && (
									<>
										{entryMode === "detailed" && (
											<div className="flex justify-between border-primary/20 border-t pt-1 text-muted-foreground">
												<span>Labour</span>
												<span>
													$
													{(entryMode === "detailed"
														? calculateDetailedTotal()
														: Number.parseFloat(totalAmount) || 0
													).toLocaleString()}
												</span>
											</div>
										)}
										<div className="flex justify-between text-muted-foreground">
											<span>Materials + margin</span>
											<span>
												$
												{calculateMaterialsTotal(
													materialItems,
													sanitizeMarginPercent(materialsMarginApplied),
												).toLocaleString()}
											</span>
										</div>
									</>
								)}
								<div className="flex justify-between border-primary/20 border-t pt-1 font-medium text-foreground">
									<span>Total</span>
									<span>
										$
										{(entryMode === "detailed"
											? calculateTimeLogTotal({
													labourTotal: calculateDetailedTotal(),
													materialItems,
													materialsMarginApplied: sanitizeMarginPercent(materialsMarginApplied),
												})
											: Number.parseFloat(totalAmount) +
												calculateMaterialsTotal(
													materialItems,
													sanitizeMarginPercent(materialsMarginApplied),
												)
										).toLocaleString()}
									</span>
								</div>
								{(marginPercent != null || commissionRate != null) &&
									(() => {
										const grandTotal =
											entryMode === "detailed"
												? calculateTimeLogTotal({
														labourTotal: calculateDetailedTotal(),
														materialItems,
														materialsMarginApplied: sanitizeMarginPercent(materialsMarginApplied),
													})
												: Number.parseFloat(totalAmount) +
													calculateMaterialsTotal(
														materialItems,
														sanitizeMarginPercent(materialsMarginApplied),
													);
										if (grandTotal <= 0) return null;
										const feeRate =
											commissionRate ??
											getCommissionRate({
												amountExGst: grandTotal,
												completedJobsWithBuilder: 0,
											}).finalRate;
										const feeAmount = grandTotal * feeRate;
										const netPayout = grandTotal - feeAmount;
										return (
											<div className="mt-2 rounded border border-amber-500/20 bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-200">
												BuildMatch platform fee ({(feeRate * 100).toFixed(1)}%):{" "}
												<strong>
													${feeAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
												</strong>{" "}
												— your net payout:{" "}
												<strong>
													${netPayout.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
												</strong>
											</div>
										);
									})()}
							</div>
						</div>
					)}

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
										// SECURITY: Validate file type and size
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
									e.target.value = "";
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

					<ReceiptUploadField
						files={receiptFiles}
						onFilesChange={setReceiptFiles}
						validationCategory="documents"
						disabled={loading || localSubmitting}
						label="Receipts (optional)"
					/>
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

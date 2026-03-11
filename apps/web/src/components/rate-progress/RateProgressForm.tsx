import { format } from "date-fns";
import {
	Calendar as CalendarIcon,
	FileText,
	Plus,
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
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { validateFile } from "@/lib/fileValidation";
import { cn } from "@/lib/utils";

export interface RateItemOption {
	id: string;
	description: string;
	unit: string;
	unit_rate: number;
	estimated_quantity: number;
}

interface RateProgressFormProps {
	rateItems: RateItemOption[];
	onSubmit: (data: {
		bid_rate_item_id: string;
		quantity_completed: number;
		work_date: Date;
		notes: string;
		receipt_files?: File[];
	}) => Promise<void>;
	loading?: boolean;
}

export default function RateProgressForm({
	rateItems,
	onSubmit,
	loading = false,
}: RateProgressFormProps) {
	const [open, setOpen] = useState(false);
	const [selectedItemId, setSelectedItemId] = useState("");
	const [quantity, setQuantity] = useState("");
	const [workDate, setWorkDate] = useState<Date>(new Date());
	const [notes, setNotes] = useState("");
	const [receiptFiles, setReceiptFiles] = useState<File[]>([]);
	const [calendarOpen, setCalendarOpen] = useState(false);
	const [submitting, setSubmitting] = useState(false);

	const selectedItem = rateItems.find((r) => r.id === selectedItemId);
	const qty = Number.parseFloat(quantity) || 0;
	const lineTotal = selectedItem ? qty * selectedItem.unit_rate : 0;

	const handleFileAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (file) {
			const result = validateFile(file, "documents");
			if (result.valid) {
				setReceiptFiles((prev) => [...prev, file]);
			} else {
				toast({
					title: "Invalid file",
					description: result.error,
					variant: "destructive",
				});
			}
		}
		e.target.value = "";
	};

	const removeFile = (index: number) => {
		setReceiptFiles((prev) => prev.filter((_, i) => i !== index));
	};

	const handleSubmit = async () => {
		if (loading || submitting) return;
		if (!selectedItemId) {
			toast({ title: "Select a rate item", variant: "destructive" });
			return;
		}
		if (qty <= 0) {
			toast({ title: "Enter quantity completed", variant: "destructive" });
			return;
		}

		setSubmitting(true);
		try {
			await onSubmit({
				bid_rate_item_id: selectedItemId,
				quantity_completed: qty,
				work_date: workDate,
				notes,
				receipt_files: receiptFiles.length > 0 ? receiptFiles : undefined,
			});

			// Reset
			setSelectedItemId("");
			setQuantity("");
			setWorkDate(new Date());
			setNotes("");
			setReceiptFiles([]);
			setOpen(false);
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button variant="outline" className="w-full">
					<Plus className="mr-2 h-4 w-4" />
					Log Progress
				</Button>
			</DialogTrigger>
			<DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[480px]">
				<DialogHeader>
					<DialogTitle>Log Rate Progress</DialogTitle>
					<DialogDescription>
						Record quantities completed against your rate schedule items.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-4">
					{/* Rate Item Selection */}
					<div className="space-y-2">
						<Label>Rate Item</Label>
						<Select value={selectedItemId} onValueChange={setSelectedItemId}>
							<SelectTrigger>
								<SelectValue placeholder="Select a rate item" />
							</SelectTrigger>
							<SelectContent>
								{rateItems.map((item) => (
									<SelectItem key={item.id} value={item.id}>
										{item.description} (${item.unit_rate}/{item.unit})
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					{/* Date */}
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

					{/* Quantity */}
					<div className="space-y-2">
						<Label>
							Quantity Completed {selectedItem ? `(${selectedItem.unit})` : ""}
						</Label>
						<Input
							type="number"
							placeholder="0"
							value={quantity}
							onChange={(e) => setQuantity(e.target.value)}
							min="0.01"
							step="0.01"
						/>
					</div>

					{/* Line total preview */}
					{selectedItem && qty > 0 && (
						<div className="rounded-lg border border-primary/20 bg-primary/10 p-3">
							<div className="flex justify-between text-sm">
								<span className="text-muted-foreground">
									{qty} {selectedItem.unit} × ${selectedItem.unit_rate}/
									{selectedItem.unit}
								</span>
								<span className="font-bold">${lineTotal.toLocaleString()}</span>
							</div>
						</div>
					)}

					{/* Notes */}
					<div className="space-y-2">
						<Label>Notes (optional)</Label>
						<Textarea
							placeholder="e.g. Completed ground floor tiling"
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							rows={2}
						/>
					</div>

					{/* Receipt uploads */}
					<div className="space-y-2">
						<Label>Receipts (optional)</Label>
						{receiptFiles.map((file, i) => (
							<div
								key={i}
								className="flex items-center gap-2 rounded bg-secondary/50 p-2 text-xs"
							>
								<FileText className="h-3 w-3 shrink-0 text-primary" />
								<span className="flex-1 truncate">{file.name}</span>
								<button
									type="button"
									onClick={() => removeFile(i)}
									className="text-muted-foreground hover:text-destructive"
								>
									<X className="h-3 w-3" />
								</button>
							</div>
						))}
						<label className="flex h-9 cursor-pointer items-center gap-2 rounded border border-dashed px-3 text-muted-foreground text-sm transition-colors hover:border-primary hover:text-primary">
							<Upload className="h-4 w-4" />
							<span>Attach receipt</span>
							<input
								type="file"
								className="hidden"
								accept=".pdf,.jpg,.jpeg,.png"
								onChange={handleFileAdd}
							/>
						</label>
					</div>
				</div>

				<DialogFooter>
					<Button
						onClick={handleSubmit}
						disabled={loading || submitting || !selectedItemId || qty <= 0}
					>
						{submitting ? "Submitting…" : "Submit Progress"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

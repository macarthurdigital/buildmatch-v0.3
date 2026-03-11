"use client";

import { format } from "date-fns";
import {
	BookOpen,
	Camera,
	Cloud,
	CloudRain,
	ExternalLink,
	FileText,
	Loader2,
	Plus,
	Snowflake,
	Sparkles,
	Sun,
	Trash2,
	Upload,
	Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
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
import { validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";

interface DiaryEntry {
	id: string;
	entry_date: string;
	weather_conditions: string | null;
	notes: string | null;
	photos: string[] | null;
	project: { name: string } | null;
	attendees: {
		id: string;
		name: string | null;
		company: string | null;
		trade: string | null;
		arrival_time: string | null;
		departure_time: string | null;
		notes: string | null;
	}[];
}

interface ProjectInvoice {
	id: string;
	project_id: string;
	job_id: string | null;
	uploaded_by: string;
	subcontractor_id: string | null;
	description: string;
	amount: number;
	invoice_date: string;
	invoice_number: string | null;
	file_url: string;
	file_name: string;
	created_at: string;
	uploader_name?: string;
	job_title?: string;
}

interface BudgetItemOption {
	id: string;
	label: string;
}

interface SubcontractorInvoicesTabProps {
	projectId: string;
	jobId?: string;
	budgetItems?: BudgetItemOption[];
}

export default function SubcontractorInvoicesTab({
	projectId,
	jobId,
	budgetItems = [],
}: SubcontractorInvoicesTabProps) {
	const isSubView = !!jobId; // When jobId is set, this is the subcontractor's read-only view
	const { profile } = useAuth();
	const [invoices, setInvoices] = useState<ProjectInvoice[]>([]);
	const [loading, setLoading] = useState(true);
	const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
	const [uploading, setUploading] = useState(false);

	// Form state
	const [description, setDescription] = useState("");
	const [amount, setAmount] = useState("");
	const [invoiceDate, setInvoiceDate] = useState(
		format(new Date(), "yyyy-MM-dd"),
	);
	const [invoiceNumber, setInvoiceNumber] = useState("");
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [selectedBudgetItemId, setSelectedBudgetItemId] = useState<string>("");
	const [diarySheetOpen, setDiarySheetOpen] = useState(false);
	const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
	const [diaryLoading, setDiaryLoading] = useState(false);
	const [diaryInvoiceDate, setDiaryInvoiceDate] = useState<string>("");
	const [ocrScanning, setOcrScanning] = useState(false);

	useEffect(() => {
		fetchInvoices();
	}, [projectId]);

	const fetchDiaryForDate = async (invoiceDate: string) => {
		setDiaryInvoiceDate(invoiceDate);
		setDiarySheetOpen(true);
		setDiaryLoading(true);
		setDiaryEntries([]);

		try {
			const { data: entries, error } = await supabase
				.from("site_diary_entries")
				.select(`
          *,
          project:builder_projects(name)
        `)
				.eq("project_id", projectId)
				.eq("entry_date", invoiceDate);

			if (error) throw error;

			if (entries && entries.length > 0) {
				// Fetch attendees for all entries
				const entryIds = entries.map((e) => e.id);
				const { data: attendees } = await supabase
					.from("site_diary_attendees")
					.select("*")
					.in("diary_entry_id", entryIds);

				const enriched = entries.map((entry) => ({
					...entry,
					attendees: (attendees || []).filter(
						(a) => a.diary_entry_id === entry.id,
					),
				}));

				setDiaryEntries(enriched as DiaryEntry[]);
			}
		} catch (error) {
			logger.error("Error fetching diary entries:", error);
			toast.error("Failed to load diary entries");
		} finally {
			setDiaryLoading(false);
		}
	};

	const getWeatherIcon = (weather: string | null) => {
		if (!weather) return <Cloud className="h-4 w-4" />;
		const w = weather.toLowerCase();
		if (w.includes("rain") || w.includes("wet"))
			return <CloudRain className="h-4 w-4" />;
		if (w.includes("sun") || w.includes("clear") || w.includes("fine"))
			return <Sun className="h-4 w-4" />;
		if (w.includes("snow") || w.includes("cold"))
			return <Snowflake className="h-4 w-4" />;
		return <Cloud className="h-4 w-4" />;
	};

	const fetchInvoices = async () => {
		try {
			let query = supabase
				.from("project_invoices")
				.select(`
          *,
          uploader:profiles!project_invoices_uploaded_by_fkey(full_name, company_name),
          job:jobs(title)
        `)
				.eq("project_id", projectId)
				.order("created_at", { ascending: false });

			// If jobId is provided, only show invoices for this specific job
			if (jobId) {
				query = query.eq("job_id", jobId);
			}

			const { data, error } = await query;
			if (error) throw error;

			const formattedInvoices = (data || []).map((inv: any) => ({
				...inv,
				uploader_name:
					inv.uploader?.company_name || inv.uploader?.full_name || "Unknown",
				job_title: inv.job?.title || null,
			}));

			setInvoices(formattedInvoices);
		} catch (error) {
			logger.error("Error fetching invoices:", error);
			toast.error("Failed to load invoices");
		} finally {
			setLoading(false);
		}
	};

	const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (file) {
			const validation = validateFile(file, "documents");
			if (!validation.valid) {
				toast.error(validation.error || "Invalid file");
				return;
			}
			setSelectedFile(file);

			// Auto-OCR: upload temporarily to get a URL, then extract amount
			if (!amount) {
				setOcrScanning(true);
				try {
					// Create a temporary signed URL for OCR
					const fileExt = file.name.split(".").pop();
					const tempPath = `ocr-temp/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

					const { data: uploadData, error: uploadError } =
						await supabase.storage
							.from("project-invoices")
							.upload(tempPath, file);

					if (!uploadError && uploadData) {
						const { data: urlData } = await supabase.storage
							.from("project-invoices")
							.createSignedUrl(uploadData.path, 600); // 10 min

						if (urlData?.signedUrl) {
							const { data: ocrResult, error: ocrError } =
								await supabase.functions.invoke("extract-invoice-amount", {
									body: { fileUrl: urlData.signedUrl },
								});

							if (!ocrError && ocrResult) {
								if (ocrResult.amount && ocrResult.confidence !== "low") {
									setAmount(String(ocrResult.amount));
									toast.success(
										`Amount auto-detected: $${Number(ocrResult.amount).toLocaleString("en-AU", { minimumFractionDigits: 2 })}`,
										{
											description: `Confidence: ${ocrResult.confidence}. Please verify.`,
										},
									);
								}
								if (ocrResult.invoice_number && !invoiceNumber) {
									setInvoiceNumber(ocrResult.invoice_number);
								}
								if (ocrResult.description && !description) {
									setDescription(ocrResult.description);
								}
							}
						}

						// Clean up temp file
						await supabase.storage.from("project-invoices").remove([tempPath]);
					}
				} catch (ocrErr) {
					logger.error("OCR extraction failed:", ocrErr);
					// Don't show error - OCR is best-effort
				} finally {
					setOcrScanning(false);
				}
			}
		}
	};

	const handleUpload = async () => {
		if (!profile || !selectedFile || !description || !amount) {
			toast.error("Please fill in all required fields");
			return;
		}

		setUploading(true);

		try {
			// Upload file to storage
			const fileExt = selectedFile.name.split(".").pop();
			const fileName = `${projectId}/${profile.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

			const { data: uploadData, error: uploadError } = await supabase.storage
				.from("project-invoices")
				.upload(fileName, selectedFile);

			if (uploadError) throw uploadError;

			// Get signed URL for private bucket
			const { data: urlData } = await supabase.storage
				.from("project-invoices")
				.createSignedUrl(uploadData.path, 60 * 60 * 24 * 365); // 1 year

			// Insert invoice record
			const { error: insertError } = await supabase
				.from("project_invoices")
				.insert({
					project_id: projectId,
					uploaded_by: profile.id,
					subcontractor_id: null, // Builder uploading on behalf
					description,
					amount: Number.parseFloat(amount),
					invoice_date: invoiceDate,
					invoice_number: invoiceNumber || null,
					file_url: urlData?.signedUrl || uploadData.path,
					file_name: selectedFile.name,
					budget_item_id: selectedBudgetItemId || null,
				} as any);

			if (insertError) throw insertError;

			toast.success("Invoice uploaded successfully");
			setUploadDialogOpen(false);
			resetForm();
			fetchInvoices();
		} catch (error) {
			logger.error("Error uploading invoice:", error);
			toast.error("Failed to upload invoice");
		} finally {
			setUploading(false);
		}
	};

	const handleDelete = async (invoiceId: string, filePath: string) => {
		if (!confirm("Are you sure you want to delete this invoice?")) return;

		try {
			// Delete from storage
			const pathParts = filePath.split("/project-invoices/");
			if (pathParts.length > 1) {
				await supabase.storage.from("project-invoices").remove([pathParts[1]]);
			}

			// Delete record
			const { error } = await supabase
				.from("project_invoices")
				.delete()
				.eq("id", invoiceId);

			if (error) throw error;

			toast.success("Invoice deleted");
			fetchInvoices();
		} catch (error) {
			logger.error("Error deleting invoice:", error);
			toast.error("Failed to delete invoice");
		}
	};

	const resetForm = () => {
		setDescription("");
		setAmount("");
		setInvoiceDate(format(new Date(), "yyyy-MM-dd"));
		setInvoiceNumber("");
		setSelectedFile(null);
		setSelectedBudgetItemId("");
	};

	const totalAmount = invoices.reduce(
		(sum, inv) => sum + Number(inv.amount),
		0,
	);

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		);
	}

	return (
		<div className="space-y-6 pb-20">
			{/* Summary Card */}
			<Card>
				<CardHeader className="pb-3">
					<div className="flex items-center justify-between">
						<div>
							<CardTitle className="text-lg">
								{isSubView ? "My Invoices" : "Subcontractor Invoices"}
							</CardTitle>
							<CardDescription>
								{isSubView
									? "Payment records for milestones and timesheets on this job"
									: "Internal invoices from subcontractors for this project"}
							</CardDescription>
						</div>
						{!isSubView && (
							<Button onClick={() => setUploadDialogOpen(true)}>
								<Plus className="mr-2 h-4 w-4" />
								Add Invoice
							</Button>
						)}
					</div>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-6 text-sm">
						<div>
							<span className="text-muted-foreground">Total Invoices:</span>{" "}
							<span className="font-semibold">{invoices.length}</span>
						</div>
						<div>
							<span className="text-muted-foreground">Total Amount:</span>{" "}
							<span className="font-semibold">
								$
								{totalAmount.toLocaleString("en-AU", {
									minimumFractionDigits: 2,
								})}
							</span>
						</div>
					</div>
				</CardContent>
			</Card>

			{/* Invoices Table */}
			{invoices.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<p className="mb-4 text-muted-foreground">
							{isSubView
								? "No payment records yet"
								: "No subcontractor invoices yet"}
						</p>
						{!isSubView && (
							<Button
								variant="outline"
								onClick={() => setUploadDialogOpen(true)}
							>
								<Upload className="mr-2 h-4 w-4" />
								Upload First Invoice
							</Button>
						)}
					</CardContent>
				</Card>
			) : (
				<Card>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Date</TableHead>
								<TableHead>Invoice #</TableHead>
								<TableHead>Subcontractor</TableHead>
								<TableHead>Description</TableHead>
								<TableHead className="text-right">Amount</TableHead>
								<TableHead className="w-[130px]">Actions</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{invoices.map((invoice) => (
								<TableRow key={invoice.id}>
									<TableCell>
										{format(new Date(invoice.invoice_date), "dd MMM yyyy")}
									</TableCell>
									<TableCell>{invoice.invoice_number || "-"}</TableCell>
									<TableCell>
										<div>
											<p className="font-medium">{invoice.uploader_name}</p>
											{invoice.job_title && (
												<p className="text-muted-foreground text-xs">
													{invoice.job_title}
												</p>
											)}
										</div>
									</TableCell>
									<TableCell className="max-w-[200px] truncate">
										{invoice.description}
									</TableCell>
									<TableCell className="text-right font-medium">
										$
										{Number(invoice.amount).toLocaleString("en-AU", {
											minimumFractionDigits: 2,
										})}
									</TableCell>
									<TableCell>
										<div className="flex items-center gap-1">
											<Button
												variant="ghost"
												size="icon"
												title="View site diary for this date"
												onClick={() => fetchDiaryForDate(invoice.invoice_date)}
											>
												<BookOpen className="h-4 w-4" />
											</Button>
											<Button variant="ghost" size="icon" asChild>
												<a
													href={invoice.file_url}
													target="_blank"
													rel="noopener noreferrer"
												>
													<ExternalLink className="h-4 w-4" />
												</a>
											</Button>
											{!isSubView && (
												<Button
													variant="ghost"
													size="icon"
													className="text-destructive hover:text-destructive"
													onClick={() =>
														handleDelete(invoice.id, invoice.file_url)
													}
												>
													<Trash2 className="h-4 w-4" />
												</Button>
											)}
										</div>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</Card>
			)}

			{/* Upload Dialog */}
			<Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Add Subcontractor Invoice</DialogTitle>
						<DialogDescription>
							Upload an invoice received from a subcontractor
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-4 py-4">
						<div className="space-y-2">
							<Label htmlFor="description">Description *</Label>
							<Input
								id="description"
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="e.g., Electrical work - Phase 1"
							/>
						</div>

						<div className="grid grid-cols-2 gap-4">
							<div className="space-y-2">
								<Label htmlFor="amount">Amount ($) *</Label>
								<Input
									id="amount"
									type="number"
									step="0.01"
									value={amount}
									onChange={(e) => setAmount(e.target.value)}
									placeholder="0.00"
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="invoiceNumber">Invoice Number</Label>
								<Input
									id="invoiceNumber"
									value={invoiceNumber}
									onChange={(e) => setInvoiceNumber(e.target.value)}
									placeholder="INV-001"
								/>
							</div>
						</div>

						<div className="space-y-2">
							<Label htmlFor="invoiceDate">Invoice Date *</Label>
							<Input
								id="invoiceDate"
								type="date"
								value={invoiceDate}
								onChange={(e) => setInvoiceDate(e.target.value)}
							/>
						</div>

						{budgetItems.length > 0 && (
							<div className="space-y-2">
								<Label>Budget Line Item</Label>
								<Select
									value={selectedBudgetItemId}
									onValueChange={setSelectedBudgetItemId}
								>
									<SelectTrigger>
										<SelectValue placeholder="Link to budget item (optional)" />
									</SelectTrigger>
									<SelectContent>
										{budgetItems.map((bi) => (
											<SelectItem key={bi.id} value={bi.id}>
												{bi.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<p className="text-muted-foreground text-xs">
									Auto-tracks this cost against your project budget
								</p>
							</div>
						)}

						<div className="space-y-2">
							<Label htmlFor="file">Invoice File (PDF, Image) *</Label>
							<div className="rounded-lg border-2 border-dashed p-4 text-center">
								{selectedFile ? (
									<div className="space-y-2">
										<div className="flex items-center justify-center gap-2">
											<FileText className="h-5 w-5 text-muted-foreground" />
											<span className="text-sm">{selectedFile.name}</span>
											<Button
												variant="ghost"
												size="sm"
												onClick={() => setSelectedFile(null)}
											>
												Remove
											</Button>
										</div>
										{ocrScanning && (
											<div className="flex items-center justify-center gap-2 text-primary text-xs">
												<Sparkles className="h-3.5 w-3.5 animate-pulse" />
												<span>Scanning invoice for amount...</span>
											</div>
										)}
									</div>
								) : (
									<label className="cursor-pointer">
										<Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
										<p className="text-muted-foreground text-sm">
											Click to upload
										</p>
										<p className="mt-1 text-muted-foreground text-xs">
											Amount will be auto-detected via AI
										</p>
										<input
											type="file"
											className="hidden"
											accept=".pdf,.jpg,.jpeg,.png,.webp"
											onChange={handleFileChange}
										/>
									</label>
								)}
							</div>
						</div>
					</div>

					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setUploadDialogOpen(false)}
						>
							Cancel
						</Button>
						<Button
							onClick={handleUpload}
							disabled={uploading || !selectedFile || !description || !amount}
						>
							{uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
							Upload Invoice
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Site Diary Cross-Reference Sheet */}
			<Sheet open={diarySheetOpen} onOpenChange={setDiarySheetOpen}>
				<SheetContent className="overflow-y-auto sm:max-w-lg">
					<SheetHeader>
						<SheetTitle className="flex items-center gap-2">
							<BookOpen className="h-5 w-5" />
							Site Diary —{" "}
							{diaryInvoiceDate &&
								format(new Date(diaryInvoiceDate + "T00:00:00"), "dd MMM yyyy")}
						</SheetTitle>
						<SheetDescription>
							Cross-reference site diary entries for this invoice date
						</SheetDescription>
					</SheetHeader>

					<div className="mt-6 space-y-6">
						{diaryLoading ? (
							<div className="flex items-center justify-center py-12">
								<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
							</div>
						) : diaryEntries.length === 0 ? (
							<div className="py-12 text-center">
								<BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
								<p className="text-muted-foreground text-sm">
									No site diary entry found for this date
								</p>
								<p className="mt-1 text-muted-foreground text-xs">
									Create one from the Calendar page to track on-site activity
								</p>
							</div>
						) : (
							diaryEntries.map((entry) => (
								<Card key={entry.id}>
									<CardContent className="space-y-4 pt-6">
										{/* Weather */}
										{entry.weather_conditions && (
											<div className="flex items-center gap-2">
												{getWeatherIcon(entry.weather_conditions)}
												<span className="font-medium text-sm">
													{entry.weather_conditions}
												</span>
											</div>
										)}

										{/* Notes */}
										{entry.notes && (
											<div>
												<p className="mb-1 font-medium text-muted-foreground text-xs">
													Notes
												</p>
												<p className="whitespace-pre-wrap text-sm">
													{entry.notes}
												</p>
											</div>
										)}

										{/* Photos */}
										{entry.photos && entry.photos.length > 0 && (
											<div>
												<div className="mb-2 flex items-center gap-1.5">
													<Camera className="h-3.5 w-3.5 text-muted-foreground" />
													<p className="font-medium text-muted-foreground text-xs">
														{entry.photos.length} Photo(s)
													</p>
												</div>
												<div className="grid grid-cols-3 gap-2">
													{entry.photos.map((url, idx) => (
														<a
															key={idx}
															href={url}
															target="_blank"
															rel="noopener noreferrer"
														>
															<img
																src={url}
																alt={`Site photo ${idx + 1}`}
																className="h-20 w-full rounded-md border object-cover transition-opacity hover:opacity-80"
															/>
														</a>
													))}
												</div>
											</div>
										)}

										{/* Attendees */}
										{entry.attendees.length > 0 && (
											<div>
												<div className="mb-2 flex items-center gap-1.5">
													<Users className="h-3.5 w-3.5 text-muted-foreground" />
													<p className="font-medium text-muted-foreground text-xs">
														{entry.attendees.length} Attendee(s) on site
													</p>
												</div>
												<div className="space-y-2">
													{entry.attendees.map((att) => (
														<div
															key={att.id}
															className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-sm"
														>
															<div>
																<p className="font-medium">
																	{att.name || "Unnamed"}
																</p>
																{att.company && (
																	<p className="text-muted-foreground text-xs">
																		{att.company}
																	</p>
																)}
																{att.trade && (
																	<Badge
																		variant="secondary"
																		className="mt-0.5 text-xs"
																	>
																		{att.trade}
																	</Badge>
																)}
															</div>
															<div className="text-right text-muted-foreground text-xs">
																{att.arrival_time && (
																	<p>In: {att.arrival_time}</p>
																)}
																{att.departure_time && (
																	<p>Out: {att.departure_time}</p>
																)}
															</div>
														</div>
													))}
												</div>
											</div>
										)}
									</CardContent>
								</Card>
							))
						)}
					</div>
				</SheetContent>
			</Sheet>
		</div>
	);
}

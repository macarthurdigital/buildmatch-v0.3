"use client";

import { useState, useCallback, useEffect } from "react";
import { format } from "date-fns";
import {
	Download,
	ExternalLink,
	File,
	FileText,
	FolderOpen,
	Image,
	Receipt,
	Trash2,
	Upload,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { ExternalJobDocument } from "@/lib/types";
import { validateFile } from "@/lib/fileValidation";
import { useCreateExternalDocument, useDeleteExternalDocument } from "@/hooks/useExternalJobs";
import { getSignedUrlForPath } from "@/hooks/useSignedUrlCached";
import { usePdfDownload } from "@/hooks/usePdfDownload";
import { pdfExportStyles } from "@/lib/pdfExport";
import { toast } from "sonner";

const BUCKET = "external-job-files";

const CATEGORIES = [
	{ value: "plan", label: "Plans", icon: FolderOpen },
	{ value: "photo", label: "Photos", icon: Image },
	{ value: "receipt", label: "Receipts", icon: Receipt },
	{ value: "scheduling", label: "Scheduling receipt", icon: FileText },
	{ value: "document", label: "Documents", icon: FileText },
] as const;

function formatFileSize(bytes: number | null): string {
	if (!bytes) return "—";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getCategoryIcon(category: string | null) {
	if (!category) return File;
	const found = CATEGORIES.find((c) => c.value === category);
	return found ? found.icon : File;
}

function DocumentListPdfSection({
	id,
	title,
	documents,
}: {
	id: string;
	title: string;
	documents: ExternalJobDocument[];
}) {
	if (documents.length === 0) return null;
	return (
		<div
			id={id}
			className="p-8"
			style={{ ...pdfExportStyles.hidden, ...pdfExportStyles.root }}
			aria-hidden
		>
			<div className="space-y-4">
				<h2 className="text-xl font-bold">{title}</h2>
				<p className="text-sm" style={pdfExportStyles.mutedText}>
					Generated: {format(new Date(), "dd MMM yyyy")} • {documents.length} item(s)
				</p>
				<table className="w-full border-collapse text-sm">
					<thead>
						<tr className="border-b" style={pdfExportStyles.headerBorder}>
							<th className="text-left py-2 font-semibold">Name</th>
							<th className="text-left py-2 font-semibold">Category</th>
							<th className="text-right py-2 font-semibold">Size</th>
							<th className="text-left py-2 font-semibold">Uploaded</th>
						</tr>
					</thead>
					<tbody>
						{documents.map((doc) => (
							<tr key={doc.id} className="border-b" style={pdfExportStyles.rowBorder}>
								<td className="py-2 font-medium">{doc.name}</td>
								<td className="py-2" style={pdfExportStyles.bodyText}>
									{doc.category ?? "—"}
								</td>
								<td className="py-2 text-right">
									{formatFileSize(doc.file_size)}
								</td>
								<td className="py-2" style={pdfExportStyles.subtleText}>
									{format(new Date(doc.created_at), "dd MMM yyyy")}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}

interface ExternalDocumentsTabProps {
	jobId: string;
	documents: ExternalJobDocument[];
}

export function ExternalDocumentsTab({
	jobId,
	documents,
}: ExternalDocumentsTabProps) {
	const { profile } = useAuth();
	const queryClient = useQueryClient();
	const { downloadPdf, generating } = usePdfDownload();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [file, setFile] = useState<File | null>(null);
	const [name, setName] = useState("");
	const [uploadCategory, setUploadCategory] = useState<string>("document");
	const [filterCategory, setFilterCategory] = useState<string>("all");
	const [deleteTarget, setDeleteTarget] = useState<ExternalJobDocument | null>(null);
	const [uploading, setUploading] = useState(false);

	const createDoc = useCreateExternalDocument(jobId, {
		onSuccess: () => {
			toast.success("Document added");
			setDialogOpen(false);
			setFile(null);
			setName("");
		},
		onError: (e) => {
			toast.error(e.message);
			setUploading(false);
		},
	});
	const deleteDoc = useDeleteExternalDocument(jobId, {
		onSuccess: () => {
			toast.success("Document deleted");
			setDeleteTarget(null);
		},
		onError: (e) => toast.error(e.message),
	});

	const getSignedUrl = useCallback(
		async (path: string): Promise<string> => {
			return getSignedUrlForPath(queryClient, BUCKET, path, 3600);
		},
		[queryClient],
	);

	async function handleUpload(e: React.FormEvent) {
		e.preventDefault();
		if (!profile?.id || !file || !name.trim()) {
			toast.error("Select a file and enter a name");
			return;
		}
		const result = validateFile(file, "documents");
		if (!result.valid) {
			toast.error(result.error ?? "Invalid file");
			return;
		}
		setUploading(true);
		try {
			const ext = file.name.split(".").pop() || "";
			const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
			const path = `${profile.id}/${jobId}/${uploadCategory}/${safeName}`;
			const { error: uploadError } = await supabase.storage
				.from(BUCKET)
				.upload(path, file, { upsert: false });
			if (uploadError) throw uploadError;
			createDoc.mutate({
				name: name.trim(),
				url: path,
				file_size: file.size,
				file_type: file.type || ext,
				category: uploadCategory,
			});
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Upload failed");
		} finally {
			setUploading(false);
		}
	}

	const filteredDocs =
		filterCategory === "all"
			? documents
			: documents.filter((d) => (d.category ?? "") === filterCategory);

	const docsByCategory = {
		plan: documents.filter((d) => (d.category ?? "") === "plan"),
		receipt: documents.filter((d) => (d.category ?? "") === "receipt"),
		scheduling: documents.filter((d) => (d.category ?? "") === "scheduling"),
	};

	function handleExportPdf(category: "plan" | "receipt" | "scheduling") {
		const elementId = `ext-docs-pdf-${category}`;
		const label = CATEGORIES.find((c) => c.value === category)?.label ?? category;
		downloadPdf(elementId, {
			filename: `${label}-${format(new Date(), "yyyy-MM-dd")}.pdf`,
		});
	}

	return (
		<>
			<Card>
				<CardHeader>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div>
							<CardTitle className="text-lg flex items-center gap-2">
								<FolderOpen className="h-5 w-5" />
								Documents
							</CardTitle>
							<CardDescription>{documents.length} files uploaded</CardDescription>
						</div>
						<div className="flex items-center gap-2">
							<Select value={uploadCategory} onValueChange={setUploadCategory}>
								<SelectTrigger className="w-[130px]">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{CATEGORIES.map((c) => (
										<SelectItem key={c.value} value={c.value}>
											{c.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<Button
								size="sm"
								className="gap-2"
								onClick={() => setDialogOpen(true)}
							>
								<Upload className="h-4 w-4" /> Upload
							</Button>
						</div>
					</div>
				</CardHeader>
				<CardContent>
					{/* Export PDF section */}
					{(docsByCategory.plan.length > 0 ||
						docsByCategory.receipt.length > 0 ||
						docsByCategory.scheduling.length > 0) && (
						<div className="mb-4 rounded-lg border bg-muted/30 p-4">
							<p className="mb-2 font-medium text-sm">Export as PDF</p>
							<div className="flex flex-wrap gap-2">
								{docsByCategory.plan.length > 0 && (
									<Button
										variant="outline"
										size="sm"
										className="gap-2"
										onClick={() => handleExportPdf("plan")}
										disabled={generating}
									>
										<Download className="h-4 w-4" />
										{generating ? "Generating…" : "Download plans PDF"}
									</Button>
								)}
								{docsByCategory.receipt.length > 0 && (
									<Button
										variant="outline"
										size="sm"
										className="gap-2"
										onClick={() => handleExportPdf("receipt")}
										disabled={generating}
									>
										<Download className="h-4 w-4" />
										{generating ? "Generating…" : "Download receipts PDF"}
									</Button>
								)}
								{docsByCategory.scheduling.length > 0 && (
									<Button
										variant="outline"
										size="sm"
										className="gap-2"
										onClick={() => handleExportPdf("scheduling")}
										disabled={generating}
									>
										<Download className="h-4 w-4" />
										{generating ? "Generating…" : "Download scheduling receipts PDF"}
									</Button>
								)}
							</div>
						</div>
					)}

					{/* Category filter */}
					<div className="flex gap-2 mb-4 flex-wrap">
						<Badge
							variant={filterCategory === "all" ? "default" : "outline"}
							className="cursor-pointer"
							onClick={() => setFilterCategory("all")}
						>
							All ({documents.length})
						</Badge>
						{CATEGORIES.map((c) => {
							const count = documents.filter(
								(d) => (d.category ?? "") === c.value,
							).length;
							return (
								<Badge
									key={c.value}
									variant={filterCategory === c.value ? "default" : "outline"}
									className="cursor-pointer"
									onClick={() => setFilterCategory(c.value)}
								>
									{c.label} ({count})
								</Badge>
							);
						})}
					</div>

					{documents.length === 0 ? (
						<p className="text-muted-foreground py-8 text-center text-sm">
							No files yet. Upload plans, receipts, photos, scheduling receipts, or documents.
						</p>
					) : (
						<div className="border rounded-lg overflow-hidden">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Name</TableHead>
										<TableHead>Category</TableHead>
										<TableHead>Size</TableHead>
										<TableHead>Uploaded</TableHead>
										<TableHead className="w-10" />
									</TableRow>
								</TableHeader>
								<TableBody>
									{filteredDocs.map((doc) => (
										<DocumentRow
											key={doc.id}
											doc={doc}
											getSignedUrl={getSignedUrl}
											onDelete={() => setDeleteTarget(doc)}
										/>
									))}
								</TableBody>
							</Table>
						</div>
					)}
				</CardContent>
			</Card>

			<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Upload document</DialogTitle>
					</DialogHeader>
					<form onSubmit={handleUpload} className="space-y-4">
						<div className="space-y-2">
							<Label htmlFor="doc-category">Category</Label>
							<Select
								value={uploadCategory}
								onValueChange={setUploadCategory}
							>
								<SelectTrigger id="doc-category">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{CATEGORIES.map((c) => (
										<SelectItem key={c.value} value={c.value}>
											{c.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-2">
							<Label htmlFor="doc-name">Display name *</Label>
							<Input
								id="doc-name"
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="e.g. Quote v2"
								required
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="doc-file">File *</Label>
							<Input
								id="doc-file"
								type="file"
								onChange={(e) => setFile(e.target.files?.[0] ?? null)}
							/>
						</div>
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => setDialogOpen(false)}
							>
								Cancel
							</Button>
							<Button
								type="submit"
								disabled={!file || !name.trim() || uploading}
							>
								{uploading ? "Uploading…" : "Upload"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			<AlertDialog
				open={!!deleteTarget}
				onOpenChange={() => setDeleteTarget(null)}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete File</AlertDialogTitle>
						<AlertDialogDescription>
							Are you sure you want to delete &quot;{deleteTarget?.name}&quot;?
							This cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (deleteTarget) deleteDoc.mutate(deleteTarget.id);
							}}
							disabled={deleteDoc.isPending}
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
						>
							{deleteDoc.isPending ? "Deleting…" : "Delete"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* Hidden printable divs for PDF export */}
			<DocumentListPdfSection
				id="ext-docs-pdf-plan"
				title="Plans"
				documents={docsByCategory.plan}
			/>
			<DocumentListPdfSection
				id="ext-docs-pdf-receipt"
				title="Receipts"
				documents={docsByCategory.receipt}
			/>
			<DocumentListPdfSection
				id="ext-docs-pdf-scheduling"
				title="Scheduling receipts"
				documents={docsByCategory.scheduling}
			/>
		</>
	);
}

function DocumentRow({
	doc,
	getSignedUrl,
	onDelete,
}: {
	doc: ExternalJobDocument;
	getSignedUrl: (path: string) => Promise<string>;
	onDelete: () => void;
}) {
	const [href, setHref] = useState<string>("#");
	useEffect(() => {
		let cancelled = false;
		getSignedUrl(doc.url).then((url) => {
			if (!cancelled) setHref(url);
		});
		return () => {
			cancelled = true;
		};
	}, [doc.url, getSignedUrl]);

	const Icon = getCategoryIcon(doc.category);

	return (
		<TableRow>
			<TableCell>
				<a
					href={href}
					target="_blank"
					rel="noopener noreferrer"
					className="flex items-center gap-2 hover:underline"
				>
					<Icon className="h-4 w-4 text-muted-foreground shrink-0" />
					<span className="font-medium">{doc.name}</span>
					<ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
				</a>
			</TableCell>
			<TableCell>
				<Badge variant="outline" className="capitalize">
					{doc.category ?? "—"}
				</Badge>
			</TableCell>
			<TableCell className="text-muted-foreground">
				{formatFileSize(doc.file_size)}
			</TableCell>
			<TableCell className="text-muted-foreground text-sm">
				{format(new Date(doc.created_at), "dd/MM/yy")}
			</TableCell>
			<TableCell>
				<Button
					variant="ghost"
					size="sm"
					className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
					onClick={onDelete}
				>
					<Trash2 className="h-4 w-4" />
				</Button>
			</TableCell>
		</TableRow>
	);
}

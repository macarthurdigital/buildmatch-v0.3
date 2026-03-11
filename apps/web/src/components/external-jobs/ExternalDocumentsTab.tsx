"use client";

import { format } from "date-fns";
import {
	File,
	FileText,
	FolderOpen,
	Image,
	Loader2,
	Receipt,
	Trash2,
	Upload,
} from "lucide-react";
import { useState } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import {
	useCreateExternalDocument,
	useDeleteExternalDocument,
	useExternalJob,
} from "@/hooks/useExternalJobs";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";
import type { ExternalJobDocument } from "@/lib/types";

interface ExternalDocumentsTabProps {
	externalJobId: string;
}

function formatFileSize(bytes: number | null): string {
	if (!bytes) return "-";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const CATEGORIES = [
	{ value: "plan", label: "Plans", icon: FolderOpen },
	{ value: "photo", label: "Photos", icon: Image },
	{ value: "receipt", label: "Receipts", icon: Receipt },
	{ value: "document", label: "Documents", icon: FileText },
];

export default function ExternalDocumentsTab({
	externalJobId,
}: ExternalDocumentsTabProps) {
	const { profile } = useAuth();
	const { toast } = useToast();
	const { data, isLoading } = useExternalJob(externalJobId);

	const docs: ExternalJobDocument[] = data?.documents ?? [];

	const createDocument = useCreateExternalDocument(externalJobId, {
		onError: (err) =>
			toast({
				title: "Error",
				description: err.message,
				variant: "destructive",
			}),
	});
	const deleteDocumentMutation = useDeleteExternalDocument(externalJobId, {
		onSuccess: () => {
			toast({ title: "File deleted" });
			setDeleteTarget(null);
		},
		onError: (err) =>
			toast({
				title: "Error",
				description: err.message,
				variant: "destructive",
			}),
	});

	const [uploading, setUploading] = useState(false);
	const [uploadCategory, setUploadCategory] = useState("document");
	const [filterCategory, setFilterCategory] = useState("all");
	const [deleteTarget, setDeleteTarget] = useState<ExternalJobDocument | null>(
		null,
	);

	const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		if (!profile?.id || !e.target.files?.length) return;
		const files = Array.from(e.target.files);
		for (const file of files) {
			const result = validateFile(file, "documents");
			if (!result.valid) {
				toast({
					title: "Invalid file",
					description: result.error,
					variant: "destructive",
				});
				return;
			}
		}

		setUploading(true);
		try {
			for (const file of files) {
				const path = `${profile.id}/${externalJobId}/${uploadCategory}/${Date.now()}-${file.name}`;
				const { error: uploadError } = await supabase.storage
					.from("external-job-files")
					.upload(path, file);
				if (uploadError) throw uploadError;
				const { data: urlData } = supabase.storage
					.from("external-job-files")
					.getPublicUrl(path);
				await createDocument.mutateAsync({
					name: file.name,
					url: urlData.publicUrl,
					file_size: file.size,
					file_type: file.type,
					category: uploadCategory,
				});
			}
			toast({ title: `${files.length} file(s) uploaded` });
		} catch (err) {
			console.error("Upload error:", err);
			toast({ title: "Failed to upload files", variant: "destructive" });
		} finally {
			setUploading(false);
			e.target.value = "";
		}
	};

	const handleDelete = () => {
		if (!deleteTarget) return;
		deleteDocumentMutation.mutate(deleteTarget.id);
	};

	const filtered =
		filterCategory === "all"
			? docs
			: docs.filter((d) => d.category === filterCategory);
	const getCategoryIcon = (cat: string | null) => {
		const found = CATEGORIES.find((c) => c.value === cat);
		return found ? found.icon : File;
	};

	if (isLoading) {
		return (
			<div className="space-y-4">
				<div className="h-10 w-full animate-pulse rounded bg-muted" />
				<div className="h-48 animate-pulse rounded bg-muted" />
			</div>
		);
	}

	return (
		<>
			<Card>
				<CardHeader>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div>
							<CardTitle className="flex items-center gap-2 text-lg">
								<FolderOpen className="h-5 w-5" />
								Documents
							</CardTitle>
							<CardDescription>{docs.length} files uploaded</CardDescription>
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
								variant="outline"
								size="sm"
								disabled={uploading}
								onClick={() =>
									document.getElementById("ext-doc-upload")?.click()
								}
							>
								{uploading ? (
									<Loader2 className="mr-1 h-4 w-4 animate-spin" />
								) : (
									<Upload className="mr-1 h-4 w-4" />
								)}
								Upload
							</Button>
							<input
								id="ext-doc-upload"
								type="file"
								multiple
								className="hidden"
								onChange={handleUpload}
							/>
						</div>
					</div>
				</CardHeader>
				<CardContent>
					<div className="mb-4 flex flex-wrap gap-2">
						<Badge
							variant={filterCategory === "all" ? "default" : "outline"}
							className="cursor-pointer"
							onClick={() => setFilterCategory("all")}
						>
							All ({docs.length})
						</Badge>
						{CATEGORIES.map((c) => {
							const count = docs.filter((d) => d.category === c.value).length;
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

					{filtered.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground text-sm">
							No files yet. Upload plans, receipts, photos, or documents.
						</p>
					) : (
						<div className="overflow-hidden rounded-lg border">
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
									{filtered.map((doc) => {
										const Icon = getCategoryIcon(doc.category);
										return (
											<TableRow key={doc.id}>
												<TableCell>
													<a
														href={doc.url}
														target="_blank"
														rel="noopener noreferrer"
														className="flex items-center gap-2 hover:underline"
													>
														<Icon className="h-4 w-4 text-muted-foreground" />
														<span className="font-medium">{doc.name}</span>
													</a>
												</TableCell>
												<TableCell>
													<Badge variant="outline" className="capitalize">
														{doc.category ?? "document"}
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
														onClick={() => setDeleteTarget(doc)}
													>
														<Trash2 className="h-4 w-4" />
													</Button>
												</TableCell>
											</TableRow>
										);
									})}
								</TableBody>
							</Table>
						</div>
					)}
				</CardContent>
			</Card>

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
							onClick={handleDelete}
							disabled={deleteDocumentMutation.isPending}
						>
							{deleteDocumentMutation.isPending ? "Deleting..." : "Delete"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}

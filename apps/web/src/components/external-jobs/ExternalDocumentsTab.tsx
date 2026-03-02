"use client";

import { useState, useCallback } from "react";
import { ExternalLink, Trash2, Upload } from "lucide-react";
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
import type { ExternalJobDocument } from "@/lib/types";
import { useCreateExternalDocument, useDeleteExternalDocument } from "@/hooks/useExternalJobs";
import { getSignedUrlForPath } from "@/hooks/useSignedUrlCached";
import { toast } from "sonner";

const BUCKET = "external-job-files";

function formatFileSize(bytes: number | null): string {
	if (!bytes) return "—";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
	const [dialogOpen, setDialogOpen] = useState(false);
	const [file, setFile] = useState<File | null>(null);
	const [name, setName] = useState("");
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
		onSuccess: () => toast.success("Document deleted"),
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
		setUploading(true);
		try {
			const ext = file.name.split(".").pop() || "";
			const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
			const path = `${profile.id}/${jobId}/${safeName}`;
			const { error: uploadError } = await supabase.storage
				.from(BUCKET)
				.upload(path, file, { upsert: false });
			if (uploadError) throw uploadError;
			createDoc.mutate({
				name: name.trim(),
				url: path,
				file_size: file.size,
				file_type: file.type || ext,
			});
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Upload failed");
		} finally {
			setUploading(false);
		}
	}

	return (
		<>
			<Card>
				<CardContent className="p-6">
					<div className="mb-4 flex items-center justify-between">
						<h3 className="font-semibold text-lg">Documents</h3>
						<Button
							size="sm"
							className="gap-2"
							onClick={() => setDialogOpen(true)}
						>
							<Upload className="h-4 w-4" /> Upload
						</Button>
					</div>
					{documents.length === 0 ? (
						<p className="text-muted-foreground py-8 text-center text-sm">
							No documents yet. Upload files to attach to this job.
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Name</TableHead>
									<TableHead>Size</TableHead>
									<TableHead>Type</TableHead>
									<TableHead className="w-[100px]" />
								</TableRow>
							</TableHeader>
							<TableBody>
								{documents.map((doc) => (
									<DocumentRow
										key={doc.id}
										doc={doc}
										getSignedUrl={getSignedUrl}
										onDelete={() => {
											if (confirm("Delete this document?")) {
												deleteDoc.mutate(doc.id);
											}
										}}
									/>
								))}
							</TableBody>
						</Table>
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

	return (
		<TableRow>
			<TableCell>
				<a
					href={href}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex items-center gap-1 text-primary hover:underline"
				>
					{doc.name}
					<ExternalLink className="h-3 w-3" />
				</a>
			</TableCell>
			<TableCell>{formatFileSize(doc.file_size)}</TableCell>
			<TableCell>{doc.file_type || "—"}</TableCell>
			<TableCell>
				<Button
					variant="ghost"
					size="icon"
					className="h-8 w-8 text-destructive hover:text-destructive"
					onClick={onDelete}
				>
					<Trash2 className="h-4 w-4" />
				</Button>
			</TableCell>
		</TableRow>
	);
}

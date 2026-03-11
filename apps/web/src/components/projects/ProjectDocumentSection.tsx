"use client";

import { format } from "date-fns";
import {
	Calendar,
	ChevronDown,
	ChevronRight,
	ExternalLink,
	FileText,
	FolderInput,
	History,
	Image,
	Link2,
	ListChecks,
	Loader2,
	RotateCw,
	Tag,
	Upload,
	X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getFileTypeDescription, validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";
import type { ProjectDocument } from "@/lib/projectTypes";
import AssignDocumentToJobsDialog from "./AssignDocumentToJobsDialog";
import ReceiptLineItemsDialog from "./ReceiptLineItemsDialog";
import SendToDepositoryDialog from "./SendToDepositoryDialog";

interface ProjectDocumentSectionProps {
	type: "plans" | "schedules" | "photos" | "receipts";
	documents: ProjectDocument[];
	onDocumentsChange: (documents: ProjectDocument[]) => void;
	projectId: string;
}

const sectionConfig = {
	plans: {
		title: "Plans",
		description: "Architectural plans, engineering drawings, etc.",
		icon: FileText,
		accept: ".pdf,.doc,.docx,.dwg,.jpg,.jpeg,.png,.webp",
		category: "documents" as const,
		uploadType: "plan" as const,
	},
	schedules: {
		title: "Schedules",
		description: "Project timelines, Gantt charts, schedules",
		icon: Calendar,
		accept: ".pdf,.doc,.docx,.xlsx,.xls",
		category: "documents" as const,
		uploadType: "schedule" as const,
	},
	photos: {
		title: "Site Photos",
		description: "Site progress photos and visual records",
		icon: Image,
		accept: "image/*,.pdf",
		category: "images" as const,
		uploadType: "photo" as const,
	},
	receipts: {
		title: "Receipts",
		description: "Purchase receipts, invoices, and expense documents",
		icon: FileText,
		accept: ".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx",
		category: "documents" as const,
		uploadType: "receipt" as const,
	},
};

export default function ProjectDocumentSection({
	type,
	documents,
	onDocumentsChange,
	projectId,
}: ProjectDocumentSectionProps) {
	const { user, profile } = useAuth();
	const [uploading, setUploading] = useState(false);
	const [assignDialogOpen, setAssignDialogOpen] = useState(false);
	const [selectedDocForAssign, setSelectedDocForAssign] =
		useState<ProjectDocument | null>(null);
	const [deleteConfirmDoc, setDeleteConfirmDoc] =
		useState<ProjectDocument | null>(null);
	const [assigningAll, setAssigningAll] = useState<string | null>(null);
	const [depotDialogOpen, setDepotDialogOpen] = useState(false);
	const [selectedDocForDepot, setSelectedDocForDepot] =
		useState<ProjectDocument | null>(null);
	const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
	const [pendingFiles, setPendingFiles] = useState<File[]>([]);
	const [revisionTargetId, setRevisionTargetId] = useState<string>("new");
	const [expandedVersionGroupId, setExpandedVersionGroupId] = useState<
		string | null
	>(null);
	const [receiptLineItemDoc, setReceiptLineItemDoc] =
		useState<ProjectDocument | null>(null);
	const [showReceiptLineItems, setShowReceiptLineItems] = useState(false);
	const config = sectionConfig[type];
	const Icon = config.icon;

	// Get current (latest) documents, sorted newest first
	const currentDocuments = documents
		.filter((d) => d.is_current !== false)
		.sort(
			(a, b) =>
				new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime(),
		);
	// Get all documents grouped by the root doc they supersede
	const getVersionChain = (docId: string): ProjectDocument[] => {
		const chain: ProjectDocument[] = [];
		// Find all docs that supersede this one (older versions)
		const findOlderVersions = (id: string) => {
			const supersededDoc = documents.find(
				(d) => d.id === id && d.is_current === false,
			);
			if (supersededDoc) {
				chain.push(supersededDoc);
			}
		};
		// Find the current doc's history by walking supersedes_id backwards
		let current = documents.find((d) => d.id === docId);
		if (!current) return chain;

		while (current?.supersedes_id) {
			const older = documents.find((d) => d.id === current!.supersedes_id);
			if (older) {
				chain.push(older);
				current = older;
			} else {
				break;
			}
		}
		return chain;
	};

	const assignToAllJobs = async (doc: ProjectDocument) => {
		if (!profile) return;
		setAssigningAll(doc.id);
		try {
			const { data: jobs, error: jobsError } = await supabase
				.from("jobs")
				.select("id")
				.eq("project_id", projectId);

			if (jobsError) throw jobsError;
			if (!jobs || jobs.length === 0) {
				toast.info("No jobs in this project to assign to");
				return;
			}

			const { data: existing, error: existError } = await supabase
				.from("job_document_assignments")
				.select("job_id")
				.eq("document_id", doc.id);

			if (existError) throw existError;

			const alreadyAssigned = new Set((existing || []).map((a) => a.job_id));
			const toAdd = jobs.filter((j) => !alreadyAssigned.has(j.id));

			if (toAdd.length === 0) {
				toast.info("Already assigned to all jobs");
				return;
			}

			const inserts = toAdd.map((j) => ({
				job_id: j.id,
				document_id: doc.id,
				document_name: doc.name,
				document_url: doc.url,
				document_type: doc.type,
				assigned_by: profile.id,
			}));

			const { error: insertError } = await supabase
				.from("job_document_assignments")
				.insert(inserts);

			if (insertError) throw insertError;
			toast.success(
				`Assigned to ${toAdd.length} job${toAdd.length !== 1 ? "s" : ""}`,
			);
		} catch (error) {
			logger.error("Error assigning to all jobs:", error);
			toast.error("Failed to assign to all jobs");
		} finally {
			setAssigningAll(null);
		}
	};

	const uploadFile = async (file: File): Promise<ProjectDocument | null> => {
		if (!user) return null;

		const validation = validateFile(file, config.category);
		if (!validation.valid) {
			toast.error(validation.error || "Invalid file");
			return null;
		}

		const fileExt = file.name.split(".").pop();
		const fileName = `${user.id}/${projectId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

		const { data, error } = await supabase.storage
			.from("project-documents")
			.upload(fileName, file);

		if (error) {
			logger.error("Error uploading file:", error);
			toast.error("Failed to upload file");
			return null;
		}

		const { data: urlData } = supabase.storage
			.from("project-documents")
			.getPublicUrl(data.path);

		return {
			id: crypto.randomUUID(),
			name: file.name,
			url: urlData.publicUrl,
			type: config.uploadType,
			uploaded_at: new Date().toISOString(),
			version: 1,
			supersedes_id: null,
			is_current: true,
		};
	};

	const handleFileSelect = (files: FileList | null) => {
		if (!files || files.length === 0) return;
		const fileArray = Array.from(files);
		handleUploadNew(fileArray);
	};

	const handleRevisionFileSelect = (files: FileList | null) => {
		if (!files || files.length === 0) return;
		const fileArray = Array.from(files);
		setPendingFiles(fileArray);
		setRevisionTargetId(
			currentDocuments.length > 0 ? currentDocuments[0].id : "new",
		);
		setRevisionDialogOpen(true);
	};

	const handleUploadNew = async (files: File[]) => {
		setUploading(true);
		try {
			const uploadPromises = files.map((file) => uploadFile(file));
			const results = await Promise.all(uploadPromises);
			const successfulUploads = results.filter(
				(r): r is ProjectDocument => r !== null,
			);

			if (successfulUploads.length > 0) {
				const updatedDocs = [...documents, ...successfulUploads];
				onDocumentsChange(updatedDocs);
				toast.success(`${successfulUploads.length} file(s) uploaded`);

				// For receipts, prompt to add cost line items
				if (type === "receipts" && successfulUploads.length === 1) {
					setReceiptLineItemDoc(successfulUploads[0]);
					setShowReceiptLineItems(true);
				}
			}
		} catch (error) {
			logger.error("Error uploading files:", error);
			toast.error("Failed to upload files");
		} finally {
			setUploading(false);
		}
	};

	const handleUploadRevision = async () => {
		if (pendingFiles.length === 0) return;
		setRevisionDialogOpen(false);

		if (revisionTargetId === "new") {
			await handleUploadNew(pendingFiles);
			setPendingFiles([]);
			return;
		}

		// Upload as revision of the selected document
		setUploading(true);
		try {
			const targetDoc = documents.find((d) => d.id === revisionTargetId);
			if (!targetDoc) {
				toast.error("Target document not found");
				return;
			}

			const targetVersion = targetDoc.version || 1;

			// Upload new files
			const uploadPromises = pendingFiles.map((file) => uploadFile(file));
			const results = await Promise.all(uploadPromises);
			const successfulUploads = results.filter(
				(r): r is ProjectDocument => r !== null,
			);

			if (successfulUploads.length > 0) {
				// Mark old doc as not current
				let updatedDocs = documents.map((d) =>
					d.id === revisionTargetId ? { ...d, is_current: false } : d,
				);

				// Add new docs with version info
				const newDocs = successfulUploads.map((doc, i) => ({
					...doc,
					version: targetVersion + 1 + i,
					supersedes_id: revisionTargetId,
					is_current: true,
				}));

				updatedDocs = [...updatedDocs, ...newDocs];
				onDocumentsChange(updatedDocs);

				// Auto-sync: update all job_document_assignments that reference the old document
				await syncRevisionToJobs(targetDoc, newDocs[0]);

				toast.success(
					`Revision uploaded (v${targetVersion + 1}) — jobs auto-updated`,
				);
			}
		} catch (error) {
			logger.error("Error uploading revision:", error);
			toast.error("Failed to upload revision");
		} finally {
			setUploading(false);
			setPendingFiles([]);
		}
	};

	const syncRevisionToJobs = async (
		oldDoc: ProjectDocument,
		newDoc: ProjectDocument,
	) => {
		if (!profile) return;
		try {
			// Find all job assignments that reference the old document
			const { data: assignments, error: fetchErr } = await supabase
				.from("job_document_assignments")
				.select("id, job_id")
				.eq("document_id", oldDoc.id);

			if (fetchErr) throw fetchErr;
			if (!assignments || assignments.length === 0) return;

			// Update each assignment to point to the new document
			for (const assignment of assignments) {
				await supabase
					.from("job_document_assignments")
					.update({
						document_id: newDoc.id,
						document_name: newDoc.name,
						document_url: newDoc.url,
						assigned_at: new Date().toISOString(),
					})
					.eq("id", assignment.id);

				// Get or create "Plans & Drawings" folder
				const { data: depotFolder } = await supabase
					.from("job_depot_folders")
					.select("id")
					.eq("job_id", assignment.job_id)
					.eq("owner_type", "builder")
					.eq("name", "Plans & Drawings")
					.is("parent_folder_id", null)
					.maybeSingle();

				const plansParentId = depotFolder?.id || null;

				// Get or create "Old Versions" subfolder inside "Plans & Drawings"
				let oldVersionsFolderId: string | null = null;
				if (plansParentId) {
					const { data: existingOldFolder } = await supabase
						.from("job_depot_folders")
						.select("id")
						.eq("job_id", assignment.job_id)
						.eq("owner_type", "builder")
						.eq("name", "Old Versions")
						.eq("parent_folder_id", plansParentId)
						.maybeSingle();

					if (existingOldFolder) {
						oldVersionsFolderId = existingOldFolder.id;
					} else {
						const { data: newFolder } = await supabase
							.from("job_depot_folders")
							.insert({
								job_id: assignment.job_id,
								name: "Old Versions",
								parent_folder_id: plansParentId,
								created_by: profile.id,
								owner_type: "builder",
							})
							.select("id")
							.single();
						oldVersionsFolderId = newFolder?.id || null;
					}
				}

				// Move old depot file into "Old Versions" subfolder with version suffix
				const oldVersion = oldDoc.version || 1;
				const oldNameWithVersion = `${oldDoc.name.replace(/(\.[^.]+)$/, "")} (v${oldVersion})${oldDoc.name.match(/(\.[^.]+)$/)?.[1] || ""}`;
				await supabase
					.from("job_depot_files")
					.update({ name: oldNameWithVersion, folder_id: oldVersionsFolderId })
					.eq("job_id", assignment.job_id)
					.eq("url", oldDoc.url)
					.eq("owner_type", "builder");

				// Add new version at the top level of "Plans & Drawings"
				await supabase.from("job_depot_files").insert({
					job_id: assignment.job_id,
					folder_id: plansParentId,
					name: newDoc.name,
					url: newDoc.url,
					file_size: null,
					file_type: null,
					uploaded_by: profile.id,
					owner_type: "builder",
				});
			}

			// Notify affected subcontractors
			const jobIds = assignments.map((a) => a.job_id);
			await notifySubcontractors(jobIds, oldDoc, newDoc);
		} catch (error) {
			logger.error("Error syncing revision to jobs:", error);
			// Don't toast here — the upload already succeeded
		}
	};

	const notifySubcontractors = async (
		jobIds: string[],
		oldDoc: ProjectDocument,
		newDoc: ProjectDocument,
	) => {
		if (!profile) return;
		try {
			// Find accepted subcontractors for these jobs
			const { data: bids, error } = await supabase
				.from("bids")
				.select("subcontractor_id, job_id, job:jobs!inner(title)")
				.in("job_id", jobIds)
				.eq("status", "accepted");

			if (error) throw error;
			if (!bids || bids.length === 0) return;

			// Send notification to each subcontractor
			for (const bid of bids) {
				const jobTitle = (bid.job as any)?.title || "a job";
				try {
					await supabase.functions.invoke("create-notification", {
						body: {
							recipientProfileId: bid.subcontractor_id,
							title: "Document Updated",
							message: `A revised ${oldDoc.type === "plan" ? "plan" : "schedule"} "${newDoc.name}" (v${newDoc.version}) has been uploaded for "${jobTitle}".`,
							type: "document_revision",
							metadata: {
								job_id: bid.job_id,
								document_id: newDoc.id,
								old_document_id: oldDoc.id,
							},
						},
					});
				} catch (notifyErr) {
					logger.error("Error notifying subcontractor:", notifyErr);
				}
			}
		} catch (error) {
			logger.error("Error finding subcontractors to notify:", error);
		}
	};

	const removeDocument = (id: string) => {
		const updatedDocs = documents.filter((doc) => doc.id !== id);
		onDocumentsChange(updatedDocs);
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-lg">
					<Icon className="h-5 w-5" />
					{config.title}
				</CardTitle>
				<CardDescription>
					{currentDocuments.length} current document(s)
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{/* Upload button */}
				<div className="space-y-2 rounded-lg border-2 border-dashed p-4 text-center">
					<p className="mb-3 text-muted-foreground text-xs">
						{getFileTypeDescription(config.category)}
					</p>
					<div className="flex items-center justify-center gap-2">
						<Button variant="outline" size="sm" disabled={uploading} asChild>
							<label className="cursor-pointer">
								{uploading ? (
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								) : (
									<Upload className="mr-2 h-4 w-4" />
								)}
								Upload {config.title}
								<input
									type="file"
									className="hidden"
									accept={config.accept}
									multiple
									onChange={(e) => handleFileSelect(e.target.files)}
								/>
							</label>
						</Button>
						{(type === "plans" || type === "schedules") &&
							currentDocuments.length > 0 && (
								<Button
									variant="secondary"
									size="sm"
									disabled={uploading}
									asChild
								>
									<label className="cursor-pointer">
										<RotateCw className="mr-2 h-4 w-4" />
										New Revision
										<input
											type="file"
											className="hidden"
											accept={config.accept}
											multiple
											onChange={(e) => handleRevisionFileSelect(e.target.files)}
										/>
									</label>
								</Button>
							)}
					</div>
				</div>

				{/* Document list — current documents */}
				<div className="space-y-2">
					{currentDocuments.length === 0 ? (
						<p className="text-muted-foreground text-sm">No {type} uploaded</p>
					) : (
						currentDocuments.map((doc) => {
							const versionChain = getVersionChain(doc.id);
							const hasHistory = versionChain.length > 0;

							return (
								<div key={doc.id} className="space-y-1">
									<div className="group flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50">
										<Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
										<a
											href={doc.url}
											target="_blank"
											rel="noopener noreferrer"
											className="flex-1 truncate text-sm hover:underline"
										>
											{doc.name}
										</a>
										{doc.version && doc.version > 1 && (
											<Badge variant="secondary" className="shrink-0 text-xs">
												v{doc.version}
											</Badge>
										)}
										<div className="flex shrink-0 items-center gap-1">
											{hasHistory && (
												<Tooltip>
													<TooltipTrigger asChild>
														<Button
															variant="ghost"
															size="sm"
															className="h-7 w-7 p-0"
															onClick={() =>
																setExpandedVersionGroupId(
																	expandedVersionGroupId === doc.id
																		? null
																		: doc.id,
																)
															}
														>
															<History className="h-4 w-4 text-muted-foreground" />
														</Button>
													</TooltipTrigger>
													<TooltipContent>
														View version history ({versionChain.length} older)
													</TooltipContent>
												</Tooltip>
											)}
											<Tooltip>
												<TooltipTrigger asChild>
													<Button
														variant="ghost"
														size="sm"
														className="h-7 w-7 p-0"
														title="Assign to specific jobs"
														onClick={() => {
															setSelectedDocForAssign(doc);
															setAssignDialogOpen(true);
														}}
													>
														<Link2 className="h-4 w-4 text-muted-foreground" />
													</Button>
												</TooltipTrigger>
												<TooltipContent>Assign to specific jobs</TooltipContent>
											</Tooltip>
											<Tooltip>
												<TooltipTrigger asChild>
													<Button
														variant="ghost"
														size="sm"
														className="h-7 w-7 p-0"
														disabled={assigningAll === doc.id}
														onClick={() => assignToAllJobs(doc)}
													>
														{assigningAll === doc.id ? (
															<Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
														) : (
															<ListChecks className="h-4 w-4 text-muted-foreground" />
														)}
													</Button>
												</TooltipTrigger>
												<TooltipContent>Assign to all jobs</TooltipContent>
											</Tooltip>
											<Tooltip>
												<TooltipTrigger asChild>
													<Button
														variant="ghost"
														size="sm"
														className="h-7 w-7 p-0"
														onClick={() => {
															setSelectedDocForDepot(doc);
															setDepotDialogOpen(true);
														}}
													>
														<FolderInput className="h-4 w-4 text-muted-foreground" />
													</Button>
												</TooltipTrigger>
												<TooltipContent>Send to Depository</TooltipContent>
											</Tooltip>
											<a
												href={doc.url}
												target="_blank"
												rel="noopener noreferrer"
												className="rounded p-1 hover:bg-muted"
											>
												<ExternalLink className="h-4 w-4 text-muted-foreground" />
											</a>
											<Button
												variant="ghost"
												size="sm"
												className="h-7 w-7 p-0 opacity-0 transition-opacity group-hover:opacity-100"
												onClick={() => setDeleteConfirmDoc(doc)}
											>
												<X className="h-4 w-4 text-destructive" />
											</Button>
										</div>
									</div>

									{/* Version history expansion */}
									{hasHistory && expandedVersionGroupId === doc.id && (
										<div className="ml-6 space-y-1 border-muted border-l-2 pl-3">
											<p className="mb-1 font-medium text-muted-foreground text-xs">
												Previous versions
											</p>
											{versionChain.map((oldDoc) => (
												<div
													key={oldDoc.id}
													className="flex items-center gap-3 rounded-md bg-muted/30 p-2 text-muted-foreground"
												>
													<Icon className="h-4 w-4 shrink-0" />
													<a
														href={oldDoc.url}
														target="_blank"
														rel="noopener noreferrer"
														className="flex-1 truncate text-xs hover:underline"
													>
														{oldDoc.name}
													</a>
													<Badge
														variant="outline"
														className="shrink-0 text-[10px]"
													>
														v{oldDoc.version || 1}
													</Badge>
													<span className="shrink-0 text-[10px]">
														{format(
															new Date(oldDoc.uploaded_at),
															"dd MMM yyyy",
														)}
													</span>
													<a
														href={oldDoc.url}
														target="_blank"
														rel="noopener noreferrer"
														className="shrink-0 rounded p-0.5 hover:bg-muted"
													>
														<ExternalLink className="h-3 w-3" />
													</a>
												</div>
											))}
										</div>
									)}
								</div>
							);
						})
					)}
				</div>
			</CardContent>

			{/* Revision Dialog */}
			<Dialog
				open={revisionDialogOpen}
				onOpenChange={(open) => {
					setRevisionDialogOpen(open);
					if (!open) setPendingFiles([]);
				}}
			>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2">
							<RotateCw className="h-5 w-5" />
							Upload as Revision?
						</DialogTitle>
						<DialogDescription>
							Is this file a revised version of an existing document? If so, it
							will automatically supersede the old version on all assigned jobs
							and notify subcontractors.
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-3">
						<p className="font-medium text-sm">
							Uploading: {pendingFiles.map((f) => f.name).join(", ")}
						</p>
						<Select
							value={revisionTargetId}
							onValueChange={setRevisionTargetId}
						>
							<SelectTrigger>
								<SelectValue placeholder="Select document to revise" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="new">
									Upload as new document (no revision)
								</SelectItem>
								{currentDocuments.map((doc) => (
									<SelectItem key={doc.id} value={doc.id}>
										Revise: {doc.name}{" "}
										{doc.version && doc.version > 1 ? `(v${doc.version})` : ""}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => {
								setRevisionDialogOpen(false);
								setPendingFiles([]);
							}}
						>
							Cancel
						</Button>
						<Button onClick={handleUploadRevision} disabled={uploading}>
							{uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
							{revisionTargetId === "new" ? "Upload as New" : "Upload Revision"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{selectedDocForAssign && (
				<AssignDocumentToJobsDialog
					open={assignDialogOpen}
					onOpenChange={(open) => {
						setAssignDialogOpen(open);
						if (!open) setSelectedDocForAssign(null);
					}}
					document={selectedDocForAssign}
					projectId={projectId}
				/>
			)}

			{selectedDocForDepot && (
				<SendToDepositoryDialog
					open={depotDialogOpen}
					onOpenChange={(open) => {
						setDepotDialogOpen(open);
						if (!open) setSelectedDocForDepot(null);
					}}
					document={selectedDocForDepot}
					projectId={projectId}
				/>
			)}

			<AlertDialog
				open={!!deleteConfirmDoc}
				onOpenChange={(open) => {
					if (!open) setDeleteConfirmDoc(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Remove Document</AlertDialogTitle>
						<AlertDialogDescription>
							Are you sure you want to remove "{deleteConfirmDoc?.name}"? This
							action cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
							onClick={() => {
								if (deleteConfirmDoc) {
									removeDocument(deleteConfirmDoc.id);
									setDeleteConfirmDoc(null);
								}
							}}
						>
							Remove
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{type === "receipts" && (
				<ReceiptLineItemsDialog
					open={showReceiptLineItems}
					onOpenChange={setShowReceiptLineItems}
					projectId={projectId}
					receipt={receiptLineItemDoc}
					defaultMarginPercent={15}
				/>
			)}
		</Card>
	);
}

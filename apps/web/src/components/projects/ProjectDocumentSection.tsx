import {
	Calendar,
	ExternalLink,
	FileText,
	FolderInput,
	History,
	Image,
	Link2,
	ListChecks,
	Loader2,
	Receipt,
	RotateCw,
	Upload,
	X,
} from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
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
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getFileTypeDescription, validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import type { ProjectDocument } from "@/lib/projectTypes";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import AssignDocumentToJobsDialog from "@/components/projects/AssignDocumentToJobsDialog";
import SendToDepositoryDialog from "@/components/projects/SendToDepositoryDialog";

interface ProjectDocumentSectionProps {
	type: "plans" | "schedules" | "photos" | "receipts";
	documents: ProjectDocument[];
	onDocumentsChange: (documents: ProjectDocument[]) => void;
	projectId: string;
	/** "card" = wrapped in Card (e.g. accordion); "fullWidth" = no card, table list */
	variant?: "card" | "fullWidth";
}

const sectionConfig = {
	plans: {
		title: "Plans",
		description: "Architectural plans, engineering drawings and images.",
		icon: FileText,
		accept: ".pdf,.doc,.docx,.dwg,.jpg,.jpeg,.png,.webp,.gif",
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
		title: "Photos",
		description: "Site photos for reference",
		icon: Image,
		accept: "image/*",
		category: "images" as const,
		uploadType: "photo" as const,
	},
	receipts: {
		title: "Receipts",
		description: "Invoices, purchase receipts, expense receipts",
		icon: Receipt,
		accept: ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.gif",
		category: "documents" as const,
		uploadType: "receipt" as const,
	},
};

export default function ProjectDocumentSection({
	type,
	documents,
	onDocumentsChange,
	projectId,
	variant = "card",
}: ProjectDocumentSectionProps) {
	const { user, profile } = useAuth();
	const [uploading, setUploading] = useState(false);
	const [assignDialogOpen, setAssignDialogOpen] = useState(false);
	const [selectedDocForAssign, setSelectedDocForAssign] =
		useState<ProjectDocument | null>(null);
	const [depotDialogOpen, setDepotDialogOpen] = useState(false);
	const [selectedDocForDepot, setSelectedDocForDepot] =
		useState<ProjectDocument | null>(null);
	const [assigningAll, setAssigningAll] = useState<string | null>(null);
	const [deleteConfirmDoc, setDeleteConfirmDoc] =
		useState<ProjectDocument | null>(null);
	const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
	const [pendingFiles, setPendingFiles] = useState<File[]>([]);
	const [revisionTargetId, setRevisionTargetId] = useState<string>("new");
	const [expandedVersionGroupId, setExpandedVersionGroupId] = useState<
		string | null
	>(null);
	const config = sectionConfig[type];
	const Icon = config.icon;

	// Current (non-superseded) documents, newest first
	const currentDocuments = documents
		.filter((d) => d.is_current !== false)
		.sort(
			(a, b) =>
				new Date(b.uploaded_at).getTime() -
				new Date(a.uploaded_at).getTime(),
		);

	function getVersionChain(docId: string): ProjectDocument[] {
		const chain: ProjectDocument[] = [];
		let current = documents.find((d) => d.id === docId);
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
	}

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

	const handleFileUpload = async (files: FileList | null) => {
		if (!files || files.length === 0) return;
		await handleUploadNew(Array.from(files));
	};

	async function handleUploadNew(files: File[]) {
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
			}
		} catch (error) {
			logger.error("Error uploading files:", error);
			toast.error("Failed to upload files");
		} finally {
			setUploading(false);
		}
	}

	const removeDocument = (id: string) => {
		const updatedDocs = documents.filter((doc) => doc.id !== id);
		onDocumentsChange(updatedDocs);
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
			if (!jobs?.length) {
				toast.info("No jobs in this project to assign to");
				return;
			}
			const { data: existing, error: existError } = await supabase
				.from("job_document_assignments")
				.select("job_id")
				.eq("document_id", doc.id);
			if (existError) throw existError;
			const alreadyAssigned = new Set((existing ?? []).map((a) => a.job_id));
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

	const FOLDER_MAP: Record<string, string> = {
		plan: "Plans & Drawings",
		schedule: "Invoices & Payments",
		photo: "Plans & Drawings",
		receipt: "Receipts",
	};

	async function syncRevisionToJobs(
		oldDoc: ProjectDocument,
		newDoc: ProjectDocument,
	): Promise<void> {
		if (!profile) return;
		const { data: assignments, error: fetchErr } = await supabase
			.from("job_document_assignments")
			.select("id, job_id")
			.eq("document_id", oldDoc.id);
		if (fetchErr) throw fetchErr;
		if (!assignments?.length) return;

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

			const targetFolder = FOLDER_MAP[oldDoc.type] ?? "Plans & Drawings";
			let { data: folder } = await supabase
				.from("job_depot_folders")
				.select("id")
				.eq("job_id", assignment.job_id)
				.eq("owner_type", "builder")
				.eq("name", targetFolder)
				.is("parent_folder_id", null)
				.maybeSingle();
			if (!folder) {
				const { data: created, error: createErr } = await supabase
					.from("job_depot_folders")
					.insert({
						job_id: assignment.job_id,
						name: targetFolder,
						owner_type: "builder",
						created_by: profile.id,
					})
					.select("id")
					.single();
				if (createErr) throw createErr;
				folder = created;
			}
			const plansParentId = folder?.id ?? null;

			let oldVersionsFolderId: string | null = null;
			if (plansParentId) {
				const { data: existingOld } = await supabase
					.from("job_depot_folders")
					.select("id")
					.eq("job_id", assignment.job_id)
					.eq("owner_type", "builder")
					.eq("name", "Old Versions")
					.eq("parent_folder_id", plansParentId)
					.maybeSingle();
				if (existingOld) {
					oldVersionsFolderId = existingOld.id;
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
					oldVersionsFolderId = newFolder?.id ?? null;
				}
			}

			const oldVersion = oldDoc.version ?? 1;
			const ext = oldDoc.name.match(/(\.[^.]+)$/)?.[1] ?? "";
			const base = oldDoc.name.replace(/(\.[^.]+)$/, "");
			const oldNameWithVersion = `${base} (v${oldVersion})${ext}`;
			await supabase
				.from("job_depot_files")
				.update({
					name: oldNameWithVersion,
					folder_id: oldVersionsFolderId,
				})
				.eq("job_id", assignment.job_id)
				.eq("url", oldDoc.url)
				.eq("owner_type", "builder");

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

		const jobIds = [...new Set(assignments.map((a) => a.job_id))];
		await notifySubcontractors(jobIds, oldDoc, newDoc);
	}

	async function notifySubcontractors(
		jobIds: string[],
		oldDoc: ProjectDocument,
		newDoc: ProjectDocument,
	): Promise<void> {
		if (!profile) return;
		const { data: bids, error } = await supabase
			.from("bids")
			.select("subcontractor_id, job_id, job:jobs!inner(title)")
			.in("job_id", jobIds)
			.eq("status", "accepted");
		if (error || !bids?.length) return;
		const docLabel =
			oldDoc.type === "plan" ? "plan" : oldDoc.type === "schedule" ? "schedule" : "document";
		const version = newDoc.version ?? 1;
		for (const bid of bids) {
			const jobTitle = (bid.job as { title?: string })?.title ?? "a job";
			const userId = await getUserIdFromProfileId(bid.subcontractor_id);
			if (!userId) continue;
			try {
				await createNotification({
					userId,
					type: "document_revision",
					title: "Document updated",
					message: `A revised ${docLabel} "${newDoc.name}" (v${version}) has been uploaded for "${jobTitle}".`,
					link: `/subcontractor/jobs/${bid.job_id}`,
					jobId: bid.job_id,
				});
			} catch (err) {
				logger.error("Error notifying subcontractor:", err);
			}
		}
	}

	const handleRevisionFileSelect = (files: FileList | null) => {
		if (!files?.length) return;
		setPendingFiles(Array.from(files));
		setRevisionTargetId(
			currentDocuments.length > 0 ? currentDocuments[0].id : "new",
		);
		setRevisionDialogOpen(true);
	};

	const handleUploadRevision = async () => {
		if (!pendingFiles.length) return;
		setRevisionDialogOpen(false);
		if (revisionTargetId === "new") {
			await handleUploadNew(pendingFiles);
			setPendingFiles([]);
			return;
		}

		const targetDoc = documents.find((d) => d.id === revisionTargetId);
		if (!targetDoc) {
			toast.error("Target document not found");
			setPendingFiles([]);
			return;
		}
		const targetVersion = targetDoc.version ?? 1;

		setUploading(true);
		try {
			const uploadPromises = pendingFiles.map((f) => uploadFile(f));
			const results = await Promise.all(uploadPromises);
			const successfulUploads = results.filter(
				(r): r is ProjectDocument => r !== null,
			);
			if (successfulUploads.length === 0) {
				setPendingFiles([]);
				return;
			}

			let updatedDocs = documents.map((d) =>
				d.id === revisionTargetId ? { ...d, is_current: false } : d,
			);
			const newDocs = successfulUploads.map((doc, i) => ({
				...doc,
				version: targetVersion + 1 + i,
				supersedes_id: revisionTargetId,
				is_current: i === 0,
			}));
			// Only first new doc is "current" for the chain
			if (newDocs.length > 1) {
				for (let i = 1; i < newDocs.length; i++) {
					newDocs[i].is_current = false;
				}
			}
			updatedDocs = [...updatedDocs, ...newDocs];
			onDocumentsChange(updatedDocs);

			await syncRevisionToJobs(targetDoc, newDocs[0]);
			toast.success(
				`Revision uploaded (v${targetVersion + 1}) — jobs updated`,
			);
		} catch (error) {
			logger.error("Error uploading revision:", error);
			toast.error("Failed to upload revision");
		} finally {
			setUploading(false);
			setPendingFiles([]);
		}
	};

	const uploadArea = (
		<div className="min-w-0 overflow-hidden rounded-lg border-2 border-dashed p-2 sm:p-4 text-center space-y-2">
			<p className="mb-2 sm:mb-3 text-muted-foreground text-[10px] sm:text-xs wrap-break-word">
				{getFileTypeDescription(config.category)}
			</p>
			<div className="flex flex-wrap items-center justify-center gap-2">
				<Button variant="outline" size="sm" disabled={uploading} asChild className="w-full sm:w-auto">
					<label className="cursor-pointer flex items-center justify-center gap-2 w-full sm:w-auto">
						{uploading ? (
							<Loader2 className="h-4 w-4 shrink-0 animate-spin" />
						) : (
							<Upload className="h-4 w-4 shrink-0" />
						)}
						<span className="truncate">Upload {config.title}</span>
						<input
							type="file"
							className="hidden"
							accept={config.accept}
							multiple
							onChange={(e) => handleFileUpload(e.target.files)}
						/>
					</label>
				</Button>
				{(type === "plans" || type === "schedules") &&
					currentDocuments.length > 0 && (
						<Button variant="secondary" size="sm" disabled={uploading} asChild className="w-full sm:w-auto">
							<label className="cursor-pointer flex items-center justify-center gap-2 w-full sm:w-auto">
								<RotateCw className="h-4 w-4 shrink-0" />
								New Revision
								<input
									type="file"
									className="hidden"
									accept={config.accept}
									multiple
									onChange={(e) =>
										handleRevisionFileSelect(e.target.files)
									}
								/>
							</label>
						</Button>
					)}
			</div>
		</div>
	);

	const renderDocActions = (
		doc: ProjectDocument,
		opts?: { deleteButtonClassName?: string }
	) => {
		const versionChain = getVersionChain(doc.id);
		const hasHistory = versionChain.length > 0;
		return (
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
										expandedVersionGroupId === doc.id ? null : doc.id,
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
								<Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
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
					className={cn("h-7 w-7 p-0", opts?.deleteButtonClassName)}
					onClick={() => setDeleteConfirmDoc(doc)}
				>
					<X className="h-4 w-4 text-destructive" />
				</Button>
			</div>
		);
	};

	const previousVersionsBlock = (doc: ProjectDocument) => {
		const versionChain = getVersionChain(doc.id);
		const hasHistory = versionChain.length > 0;
		if (!hasHistory || expandedVersionGroupId !== doc.id) return null;
		return (
			<div key={doc.id} className="ml-4 sm:ml-6 space-y-1 border-l-2 border-muted pl-3 mt-2">
				<p className="text-muted-foreground text-xs font-medium mb-1">
					Previous versions
				</p>
				{versionChain.map((oldDoc) => (
					<div
						key={oldDoc.id}
						className="flex items-center gap-2 sm:gap-3 p-2 rounded-md bg-muted/30 text-muted-foreground"
					>
						<Icon className="h-4 w-4 shrink-0" />
						<Tooltip>
							<TooltipTrigger asChild>
								<a
									href={oldDoc.url}
									target="_blank"
									rel="noopener noreferrer"
									className="text-xs truncate flex-1 hover:underline min-w-0"
								>
									{oldDoc.name}
								</a>
							</TooltipTrigger>
							<TooltipContent>{oldDoc.name}</TooltipContent>
						</Tooltip>
						<Badge variant="outline" className="text-[10px] shrink-0">
							v{oldDoc.version ?? 1}
						</Badge>
						<span className="text-[10px] shrink-0">
							{format(new Date(oldDoc.uploaded_at), "dd MMM yyyy")}
						</span>
						<a
							href={oldDoc.url}
							target="_blank"
							rel="noopener noreferrer"
							className="p-0.5 hover:bg-muted rounded shrink-0"
						>
							<ExternalLink className="h-3 w-3" />
						</a>
					</div>
				))}
			</div>
		);
	};

	return (
		<>
			{variant === "fullWidth" ? (
				<div className="space-y-4 min-w-0 w-full max-w-full">
					<div className="flex items-center gap-2">
						<Icon className="h-5 w-5 text-primary" />
						<h3 className="font-semibold text-lg">{config.title}</h3>
						<span className="text-muted-foreground text-sm">
							{currentDocuments.length} current document(s)
						</span>
					</div>
					{uploadArea}
					{currentDocuments.length === 0 ? (
						<p className="text-muted-foreground text-sm">No {type} uploaded</p>
					) : (
						<>
							{/* Mobile: stacked list (no table) to avoid overflow */}
							<div className="space-y-2 md:hidden">
								{currentDocuments.map((doc) => {
									const versionChain = getVersionChain(doc.id);
									const hasHistory = versionChain.length > 0;
									return (
										<div key={doc.id} className="space-y-1">
											<div className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border p-3 transition-colors hover:bg-muted/50">
												<Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
												<Tooltip>
													<TooltipTrigger asChild>
														<a
															href={doc.url}
															target="_blank"
															rel="noopener noreferrer"
															className="min-w-0 flex-1 truncate text-sm hover:underline"
														>
															{doc.name}
														</a>
													</TooltipTrigger>
													<TooltipContent>{doc.name}</TooltipContent>
												</Tooltip>
												{(doc.version ?? 0) > 1 && (
													<Badge variant="secondary" className="text-xs shrink-0">
														v{doc.version}
													</Badge>
												)}
												<span className="w-full shrink-0 text-muted-foreground text-xs sm:w-auto">
													{format(new Date(doc.uploaded_at), "dd MMM yyyy")}
												</span>
												<div className="flex w-full shrink-0 flex-wrap items-center gap-1 sm:w-auto">
													{renderDocActions(doc)}
												</div>
											</div>
											{hasHistory && expandedVersionGroupId === doc.id && (
												<div className="ml-4 space-y-1 border-l-2 border-muted pl-3">
													<p className="text-muted-foreground text-xs font-medium mb-1">
														Previous versions
													</p>
													{versionChain.map((oldDoc) => (
														<div
															key={oldDoc.id}
															className="flex flex-wrap items-center gap-2 p-2 rounded-md bg-muted/30 text-muted-foreground"
														>
															<Icon className="h-4 w-4 shrink-0" />
															<Tooltip>
																<TooltipTrigger asChild>
																	<a
																		href={oldDoc.url}
																		target="_blank"
																		rel="noopener noreferrer"
																		className="text-xs truncate min-w-0 flex-1 hover:underline"
																	>
																		{oldDoc.name}
																	</a>
																</TooltipTrigger>
																<TooltipContent>{oldDoc.name}</TooltipContent>
															</Tooltip>
															<Badge variant="outline" className="text-[10px] shrink-0">
																v{oldDoc.version ?? 1}
															</Badge>
															<span className="text-[10px] shrink-0">
																{format(new Date(oldDoc.uploaded_at), "dd MMM yyyy")}
															</span>
															<a
																href={oldDoc.url}
																target="_blank"
																rel="noopener noreferrer"
																className="p-0.5 hover:bg-muted rounded shrink-0"
															>
																<ExternalLink className="h-3 w-3" />
															</a>
														</div>
													))}
												</div>
											)}
										</div>
									);
								})}
							</div>

							{/* Desktop: table */}
							<div className="hidden md:block">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Name</TableHead>
											<TableHead className="w-[90px]">Version</TableHead>
											<TableHead className="w-[110px]">Date</TableHead>
											<TableHead className="w-[1%]">Actions</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{currentDocuments.map((doc) => (
											<TableRow key={doc.id}>
												<TableCell className="min-w-0 max-w-[320px]">
													<Tooltip>
														<TooltipTrigger asChild>
															<a
																href={doc.url}
																target="_blank"
																rel="noopener noreferrer"
																className="truncate block text-sm hover:underline"
															>
																{doc.name}
															</a>
														</TooltipTrigger>
														<TooltipContent>{doc.name}</TooltipContent>
													</Tooltip>
												</TableCell>
												<TableCell>
													{(doc.version ?? 0) > 1 ? (
														<Badge variant="secondary" className="text-xs">
															v{doc.version}
														</Badge>
													) : (
														"—"
													)}
												</TableCell>
												<TableCell className="text-muted-foreground text-sm">
													{format(new Date(doc.uploaded_at), "dd MMM yyyy")}
												</TableCell>
												<TableCell>{renderDocActions(doc)}</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
								{currentDocuments.map((doc) => previousVersionsBlock(doc))}
							</div>
						</>
					)}
				</div>
			) : (
				<Card className="min-w-0">
					<CardHeader className="px-3 sm:px-6">
						<CardTitle className="flex items-center gap-2 text-base sm:text-lg">
							<Icon className="h-4 w-4 sm:h-5 sm:w-5" />
							{config.title}
						</CardTitle>
						<CardDescription>
							{currentDocuments.length} current document(s)
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4 px-3 sm:px-6">
						{uploadArea}

						<div className="space-y-2">
							{currentDocuments.length === 0 ? (
								<p className="text-muted-foreground text-sm">No {type} uploaded</p>
							) : (
								currentDocuments.map((doc) => {
									const versionChain = getVersionChain(doc.id);
									const hasHistory = versionChain.length > 0;
									return (
										<div key={doc.id} className="space-y-1">
											<div className="group flex min-w-0 items-center gap-2 sm:gap-3 rounded-lg border p-2 sm:p-3 transition-colors hover:bg-muted/50">
												<Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
												<Tooltip>
													<TooltipTrigger asChild>
														<a
															href={doc.url}
															target="_blank"
															rel="noopener noreferrer"
															className="flex-1 truncate text-sm hover:underline min-w-0"
														>
															{doc.name}
														</a>
													</TooltipTrigger>
													<TooltipContent>{doc.name}</TooltipContent>
												</Tooltip>
												{(doc.version ?? 0) > 1 && (
													<Badge variant="secondary" className="text-xs shrink-0">
														v{doc.version}
													</Badge>
												)}
												{renderDocActions(doc, {
													deleteButtonClassName: "opacity-0 transition-opacity group-hover:opacity-100",
												})}
											</div>

											{hasHistory && expandedVersionGroupId === doc.id && (
												<div className="ml-4 sm:ml-6 space-y-1 border-l-2 border-muted pl-3">
													<p className="text-muted-foreground text-xs font-medium mb-1">
														Previous versions
													</p>
													{versionChain.map((oldDoc) => (
														<div
															key={oldDoc.id}
															className="flex items-center gap-2 sm:gap-3 p-2 rounded-md bg-muted/30 text-muted-foreground"
														>
															<Icon className="h-4 w-4 shrink-0" />
															<Tooltip>
																<TooltipTrigger asChild>
																	<a
																		href={oldDoc.url}
																		target="_blank"
																		rel="noopener noreferrer"
																		className="text-xs truncate flex-1 hover:underline min-w-0"
																	>
																		{oldDoc.name}
																	</a>
																</TooltipTrigger>
																<TooltipContent>{oldDoc.name}</TooltipContent>
															</Tooltip>
															<Badge variant="outline" className="text-[10px] shrink-0">
																v{oldDoc.version ?? 1}
															</Badge>
															<span className="text-[10px] shrink-0">
																{format(new Date(oldDoc.uploaded_at), "dd MMM yyyy")}
															</span>
															<a
																href={oldDoc.url}
																target="_blank"
																rel="noopener noreferrer"
																className="p-0.5 hover:bg-muted rounded shrink-0"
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
				</Card>
			)}

			{/* Revision dialog */}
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
						<p className="text-sm font-medium">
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
								{currentDocuments.map((d) => (
									<SelectItem key={d.id} value={d.id}>
										Revise: {d.name}{" "}
										{(d.version ?? 0) > 1 ? `(v${d.version})` : ""}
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
						<Button
							onClick={handleUploadRevision}
							disabled={uploading}
						>
							{uploading && (
								<Loader2 className="h-4 w-4 mr-2 animate-spin" />
							)}
							{revisionTargetId === "new"
								? "Upload as New"
								: "Upload Revision"}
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
							Are you sure you want to remove &quot;{deleteConfirmDoc?.name}
							&quot;? This action cannot be undone.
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
		</>
	);
}

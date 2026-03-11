"use client";

import { format } from "date-fns";
import {
	Calendar,
	ExternalLink,
	FileCheck,
	FileText,
	FolderOpen,
	Image,
	Loader2,
	Receipt,
	RotateCw,
	Upload,
	X,
} from "lucide-react";
import { useEffect, useState } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";
import type { ProjectDocument } from "@/lib/projectTypes";

interface JobDocumentAssignment {
	id: string;
	job_id: string;
	document_id: string;
	document_name: string;
	document_url: string;
	document_type: string;
	assigned_at: string;
}

interface JobDocumentsSectionProps {
	jobId: string;
	isBuilder: boolean;
	projectId?: string;
	onRefresh?: () => void;
}

const typeConfig: Record<
	string,
	{ icon: typeof FileText; label: string; color: string }
> = {
	plan: {
		icon: FileText,
		label: "Plan",
		color: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
	},
	schedule: {
		icon: Calendar,
		label: "Schedule",
		color:
			"bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
	},
	photo: {
		icon: Image,
		label: "Photo",
		color:
			"bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
	},
	receipt: {
		icon: Receipt,
		label: "Receipt",
		color:
			"bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
	},
	invoice: {
		icon: Receipt,
		label: "Invoice",
		color:
			"bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
	},
	contract: {
		icon: FileCheck,
		label: "Contract",
		color: "bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-400",
	},
};

const tabDefinitions = [
	{ key: "plan", label: "Plans", icon: FileText },
	{ key: "photo", label: "Photos", icon: Image },
	{ key: "schedule", label: "Schedules", icon: Calendar },
	{ key: "receipt", label: "Receipts", icon: Receipt },
	{ key: "contract", label: "Contracts", icon: FileCheck },
	{ key: "invoice", label: "Invoices", icon: Receipt },
];

function DocumentList({
	documents,
	isBuilder,
	removing,
	onRemove,
}: {
	documents: JobDocumentAssignment[];
	isBuilder: boolean;
	removing: string | null;
	onRemove: (doc: JobDocumentAssignment) => void;
}) {
	if (documents.length === 0) {
		return (
			<p className="py-4 text-center text-muted-foreground text-sm">
				No documents in this category
			</p>
		);
	}

	return (
		<div className="space-y-2">
			{documents.map((doc) => {
				const config = typeConfig[doc.document_type] || typeConfig.plan;
				const Icon = config.icon;

				return (
					<div
						key={doc.id}
						className="group flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
					>
						<Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
						<div className="min-w-0 flex-1">
							<a
								href={doc.document_url}
								target="_blank"
								rel="noopener noreferrer"
								className="block truncate font-medium text-sm hover:underline"
							>
								{doc.document_name}
							</a>
							<p className="text-muted-foreground text-xs">
								Added {format(new Date(doc.assigned_at), "dd MMM yyyy, h:mm a")}
							</p>
						</div>
						<a
							href={doc.document_url}
							target="_blank"
							rel="noopener noreferrer"
							className="shrink-0 rounded p-1 hover:bg-muted"
						>
							<ExternalLink className="h-4 w-4 text-muted-foreground" />
						</a>
						{isBuilder && doc.document_type !== "contract" && (
							<Button
								variant="ghost"
								size="sm"
								className="h-7 w-7 shrink-0 p-0 opacity-0 transition-opacity group-hover:opacity-100"
								disabled={removing === doc.id}
								onClick={() => onRemove(doc)}
							>
								{removing === doc.id ? (
									<Loader2 className="h-4 w-4 animate-spin" />
								) : (
									<X className="h-4 w-4 text-destructive" />
								)}
							</Button>
						)}
					</div>
				);
			})}
		</div>
	);
}

export default function JobDocumentsSection({
	jobId,
	isBuilder,
	projectId,
	onRefresh,
}: JobDocumentsSectionProps) {
	const { user, profile } = useAuth();
	const [documents, setDocuments] = useState<JobDocumentAssignment[]>([]);
	const [loading, setLoading] = useState(true);
	const [removing, setRemoving] = useState<string | null>(null);
	const [deleteConfirmDoc, setDeleteConfirmDoc] =
		useState<JobDocumentAssignment | null>(null);
	const [uploading, setUploading] = useState(false);

	const [timesheetReceipts, setTimesheetReceipts] = useState<
		JobDocumentAssignment[]
	>([]);

	// Revision state
	const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
	const [revisionPendingFiles, setRevisionPendingFiles] = useState<File[]>([]);
	const [revisionTargetId, setRevisionTargetId] = useState<string>("");
	const [projectDocs, setProjectDocs] = useState<{
		plans: ProjectDocument[];
		schedules: ProjectDocument[];
	}>({ plans: [], schedules: [] });
	const [revisionUploading, setRevisionUploading] = useState(false);

	useEffect(() => {
		fetchDocuments();
		fetchTimesheetReceipts();
	}, [jobId]);

	const fetchDocuments = async () => {
		try {
			const { data, error } = await supabase
				.from("job_document_assignments")
				.select("*")
				.eq("job_id", jobId)
				.order("assigned_at", { ascending: false });

			if (error) throw error;
			setDocuments(data || []);
		} catch (error) {
			logger.error("Error fetching job documents:", error);
		} finally {
			setLoading(false);
		}
	};

	const fetchTimesheetReceipts = async () => {
		try {
			const { data, error } = await supabase
				.from("time_logs")
				.select("id, attachments, work_date, description")
				.eq("job_id", jobId)
				.not("attachments", "eq", "{}");

			if (error) throw error;

			const receipts: JobDocumentAssignment[] = [];
			for (const log of data || []) {
				const attachments = (log.attachments as string[]) || [];
				for (let i = 0; i < attachments.length; i++) {
					const url = attachments[i];
					const fileName = decodeURIComponent(
						url.split("/").pop() || "Receipt",
					);
					const cleanName = fileName.replace(/^\d+-/, "");
					receipts.push({
						id: `tl-${log.id}-${i}`,
						job_id: jobId,
						document_id: `tl-${log.id}-${i}`,
						document_name: `${cleanName} (${log.work_date})`,
						document_url: url,
						document_type: "receipt",
						assigned_at: log.work_date,
					});
				}
			}
			setTimesheetReceipts(receipts);
		} catch (error) {
			logger.error("Error fetching timesheet receipts:", error);
		}
	};

	const handleRemove = async (assignmentId: string) => {
		setRemoving(assignmentId);
		try {
			const { error } = await supabase
				.from("job_document_assignments")
				.delete()
				.eq("id", assignmentId);

			if (error) throw error;
			setDocuments((prev) => prev.filter((d) => d.id !== assignmentId));
			toast.success("Document removed from job");
			onRefresh?.();
		} catch (error) {
			logger.error("Error removing document assignment:", error);
			toast.error("Failed to remove document");
		} finally {
			setRemoving(null);
		}
	};

	const getDocumentType = (file: File): string => {
		if (file.type.startsWith("image/")) return "photo";
		const name = file.name.toLowerCase();
		if (name.includes("receipt")) return "photo";
		if (name.includes("invoice")) return "invoice";
		if (name.includes("contract") || name.includes("agreement"))
			return "contract";
		if (
			name.includes("schedule") ||
			name.includes("gantt") ||
			name.includes("timeline")
		)
			return "schedule";
		return "plan";
	};

	const getDepotFolder = (docType: string): string => {
		switch (docType) {
			case "photo":
				return "Plans & Drawings";
			case "invoice":
				return "Invoices & Payments";
			case "contract":
				return "Contracts & Agreements";
			case "schedule":
				return "Plans & Drawings";
			default:
				return "Plans & Drawings";
		}
	};

	const getProjectDocField = (
		docType: string,
	): "plans" | "schedules" | "photos" | null => {
		switch (docType) {
			case "plan":
				return "plans";
			case "schedule":
				return "schedules";
			case "photo":
				return "photos";
			default:
				return null;
		}
	};

	const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
		if (!profile || !e.target.files?.length) return;
		const fileList = Array.from(e.target.files);

		for (const file of fileList) {
			const validation = validateFile(file, "documents");
			if (!validation.valid) {
				toast.error(validation.error || "Invalid file");
				e.target.value = "";
				return;
			}
		}

		setUploading(true);
		try {
			const ownerType = isBuilder ? "builder" : "subcontractor";

			for (const file of fileList) {
				const filePath = `${profile.user_id}/${jobId}/${Date.now()}-${file.name}`;
				const { error: uploadError } = await supabase.storage
					.from("job-attachments")
					.upload(filePath, file);
				if (uploadError) throw uploadError;

				const { data: urlData } = supabase.storage
					.from("job-attachments")
					.getPublicUrl(filePath);

				const publicUrl = urlData.publicUrl;
				const docType = getDocumentType(file);

				// Add to job_document_assignments
				await supabase.from("job_document_assignments").insert({
					job_id: jobId,
					document_id: `upload-${Date.now()}-${file.name}`,
					document_name: file.name,
					document_url: publicUrl,
					document_type: docType,
					assigned_by: profile.id,
				});

				// Mirror to job depot (depository)
				const depotFolderName = getDepotFolder(docType);
				let folderId: string | null = null;

				const { data: existingFolder } = await supabase
					.from("job_depot_folders")
					.select("id")
					.eq("job_id", jobId)
					.eq("owner_type", ownerType)
					.eq("name", depotFolderName)
					.is("parent_folder_id", null)
					.maybeSingle();

				if (existingFolder) {
					folderId = existingFolder.id;
				} else {
					const { data: newFolder } = await supabase
						.from("job_depot_folders")
						.insert({
							job_id: jobId,
							name: depotFolderName,
							parent_folder_id: null,
							created_by: profile.id,
							owner_type: ownerType,
						})
						.select("id")
						.single();
					folderId = newFolder?.id || null;
				}

				await supabase.from("job_depot_files").insert({
					job_id: jobId,
					folder_id: folderId,
					name: file.name,
					url: publicUrl,
					file_size: file.size,
					file_type: file.type,
					uploaded_by: profile.id,
					owner_type: ownerType,
				});

				// Sync to project-level documents if job is linked to a project
				if (projectId) {
					const projectField = getProjectDocField(docType);
					if (projectField) {
						try {
							const { data: projData } = await supabase
								.from("builder_projects")
								.select(projectField)
								.eq("id", projectId)
								.single();

							if (projData) {
								const existingDocs = (
									Array.isArray(projData[projectField])
										? projData[projectField]
										: []
								) as ProjectDocument[];
								const newProjectDoc: ProjectDocument = {
									id: `upload-${Date.now()}-${file.name}`,
									name: file.name,
									url: publicUrl,
									type:
										docType === "plan"
											? "plan"
											: docType === "schedule"
												? "schedule"
												: "photo",
									uploaded_at: new Date().toISOString(),
									version: 1,
									supersedes_id: null,
									is_current: true,
								};
								await supabase
									.from("builder_projects")
									.update({
										[projectField]: [...existingDocs, newProjectDoc] as any,
										updated_at: new Date().toISOString(),
									})
									.eq("id", projectId);
							}
						} catch (syncErr) {
							logger.error("Error syncing to project documents:", syncErr);
						}
					}
				}
			}

			toast.success(`${fileList.length} file(s) uploaded`);
			fetchDocuments();
			onRefresh?.();
		} catch (error) {
			logger.error("Error uploading files:", error);
			toast.error("Failed to upload files");
		} finally {
			setUploading(false);
			e.target.value = "";
		}
	};

	// --- Revision flow ---
	const fetchProjectDocsForRevision = async () => {
		if (!projectId) return;
		try {
			const { data, error } = await supabase
				.from("builder_projects")
				.select("plans, schedules")
				.eq("id", projectId)
				.single();

			if (error) throw error;
			const plans = (Array.isArray(data?.plans)
				? data.plans
				: []) as unknown as ProjectDocument[];
			const schedules = (Array.isArray(data?.schedules)
				? data.schedules
				: []) as unknown as ProjectDocument[];
			const currentPlans = plans.filter((d) => d.is_current !== false);
			const currentSchedules = schedules.filter((d) => d.is_current !== false);
			setProjectDocs({ plans: currentPlans, schedules: currentSchedules });

			// Auto-select the first available doc
			const allCurrent = [...currentPlans, ...currentSchedules];
			if (allCurrent.length > 0) {
				setRevisionTargetId(allCurrent[0].id);
			}
		} catch (error) {
			logger.error("Error fetching project docs for revision:", error);
		}
	};

	const handleRevisionFileSelect = async (
		e: React.ChangeEvent<HTMLInputElement>,
	) => {
		if (!e.target.files?.length) return;
		const fileArray = Array.from(e.target.files);

		for (const file of fileArray) {
			const validation = validateFile(file, "documents");
			if (!validation.valid) {
				toast.error(validation.error || "Invalid file");
				e.target.value = "";
				return;
			}
		}

		setRevisionPendingFiles(fileArray);
		await fetchProjectDocsForRevision();
		setRevisionDialogOpen(true);
		e.target.value = "";
	};

	const handleConfirmRevision = async () => {
		if (
			!user ||
			!profile ||
			!projectId ||
			revisionPendingFiles.length === 0 ||
			!revisionTargetId
		)
			return;
		setRevisionDialogOpen(false);
		setRevisionUploading(true);

		try {
			// Find the target doc from project data
			const allDocs = [...projectDocs.plans, ...projectDocs.schedules];
			const targetDoc = allDocs.find((d) => d.id === revisionTargetId);
			if (!targetDoc) {
				toast.error("Target document not found");
				return;
			}

			const targetVersion = targetDoc.version || 1;
			const docType = targetDoc.type; // 'plan' or 'schedule'
			const fieldName = docType === "plan" ? "plans" : "schedules";

			// Fetch the full project field
			const { data: projectData, error: fetchErr } = await supabase
				.from("builder_projects")
				.select(fieldName)
				.eq("id", projectId)
				.single();

			if (fetchErr) throw fetchErr;
			const allFieldDocs = (
				Array.isArray(projectData?.[fieldName]) ? projectData[fieldName] : []
			) as ProjectDocument[];

			// Upload the new file(s) to storage
			const newDocs: ProjectDocument[] = [];
			for (const file of revisionPendingFiles) {
				const fileExt = file.name.split(".").pop();
				const fileName = `${user.id}/${projectId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
				const { data, error } = await supabase.storage
					.from("project-documents")
					.upload(fileName, file);
				if (error) throw error;

				const { data: urlData } = supabase.storage
					.from("project-documents")
					.getPublicUrl(data.path);
				newDocs.push({
					id: crypto.randomUUID(),
					name: file.name,
					url: urlData.publicUrl,
					type: docType,
					uploaded_at: new Date().toISOString(),
					version: targetVersion + 1,
					supersedes_id: revisionTargetId,
					is_current: true,
				});
			}

			// Mark old doc as not current, add new docs
			const updatedFieldDocs = allFieldDocs.map((d) =>
				d.id === revisionTargetId ? { ...d, is_current: false } : d,
			);
			updatedFieldDocs.push(...newDocs);

			// Save to project
			const { error: updateErr } = await supabase
				.from("builder_projects")
				.update({ [fieldName]: updatedFieldDocs })
				.eq("id", projectId);
			if (updateErr) throw updateErr;

			// Auto-sync: update all job_document_assignments referencing old doc
			const newDoc = newDocs[0];
			const { data: assignments } = await supabase
				.from("job_document_assignments")
				.select("id, job_id")
				.eq("document_id", targetDoc.id);

			if (assignments && assignments.length > 0) {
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
									created_by: profile!.id,
									owner_type: "builder",
								})
								.select("id")
								.single();
							oldVersionsFolderId = newFolder?.id || null;
						}
					}

					// Move old depot file into "Old Versions" subfolder with version suffix
					const oldVersion = targetDoc.version || 1;
					const oldNameWithVersion = `${targetDoc.name.replace(/(\.[^.]+)$/, "")} (v${oldVersion})${targetDoc.name.match(/(\.[^.]+)$/)?.[1] || ""}`;
					await supabase
						.from("job_depot_files")
						.update({
							name: oldNameWithVersion,
							folder_id: oldVersionsFolderId,
						})
						.eq("job_id", assignment.job_id)
						.eq("url", targetDoc.url)
						.eq("owner_type", "builder");

					// Add new version at the top level of "Plans & Drawings"
					await supabase.from("job_depot_files").insert({
						job_id: assignment.job_id,
						folder_id: plansParentId,
						name: newDoc.name,
						url: newDoc.url,
						file_size: null,
						file_type: null,
						uploaded_by: profile!.id,
						owner_type: "builder",
					});
				}

				// Notify subcontractors
				const jobIds = assignments.map((a) => a.job_id);
				const { data: bids } = await supabase
					.from("bids")
					.select("subcontractor_id, job_id, job:jobs!inner(title)")
					.in("job_id", jobIds)
					.eq("status", "accepted");

				if (bids) {
					for (const bid of bids) {
						const jobTitle = (bid.job as any)?.title || "a job";
						try {
							await supabase.functions.invoke("create-notification", {
								body: {
									recipientProfileId: bid.subcontractor_id,
									title: "Document Updated",
									message: `A revised ${docType} "${newDoc.name}" (v${newDoc.version}) has been uploaded for "${jobTitle}".`,
									type: "document_revision",
									metadata: { job_id: bid.job_id, document_id: newDoc.id },
								},
							});
						} catch (notifyErr) {
							logger.error("Error notifying subcontractor:", notifyErr);
						}
					}
				}
			}

			toast.success(
				`Revision uploaded (v${targetVersion + 1}) — all jobs auto-updated`,
			);
			fetchDocuments();
		} catch (error) {
			logger.error("Error uploading revision:", error);
			toast.error("Failed to upload revision");
		} finally {
			setRevisionUploading(false);
			setRevisionPendingFiles([]);
		}
	};

	const allRevisionDocs = [...projectDocs.plans, ...projectDocs.schedules];
	const hasRevisionTargets = allRevisionDocs.length > 0;

	if (loading) {
		return (
			<Card>
				<CardContent className="flex items-center justify-center py-6">
					<Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
				</CardContent>
			</Card>
		);
	}

	// Group documents by type
	const grouped: Record<string, JobDocumentAssignment[]> = {};
	for (const tab of tabDefinitions) {
		grouped[tab.key] = documents.filter((d) => d.document_type === tab.key);
	}
	// Merge timesheet receipts into the receipt tab
	grouped["receipt"] = [...(grouped["receipt"] || []), ...timesheetReceipts];

	const defaultTab =
		tabDefinitions.find((t) => grouped[t.key].length > 0)?.key || "plan";
	const uploadInputId = `job-doc-upload-${jobId}-${isBuilder ? "b" : "s"}`;
	const revisionInputId = `job-doc-revision-${jobId}`;

	return (
		<>
			<Card>
				<CardHeader>
					<div className="flex items-center justify-between">
						<div>
							<CardTitle className="flex items-center gap-2 text-lg">
								<FolderOpen className="h-5 w-5" />
								Project Documents{" "}
								{documents.length > 0 && `(${documents.length})`}
							</CardTitle>
							<CardDescription>
								Documents and files for this job
							</CardDescription>
						</div>
						<div className="flex items-center gap-2">
							<Button
								variant="outline"
								size="sm"
								disabled={uploading || revisionUploading}
								onClick={() => document.getElementById(uploadInputId)?.click()}
							>
								{uploading ? (
									<Loader2 className="mr-1 h-4 w-4 animate-spin" />
								) : (
									<Upload className="mr-1 h-4 w-4" />
								)}
								Upload
							</Button>
							<input
								id={uploadInputId}
								type="file"
								multiple
								className="hidden"
								accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx"
								onChange={handleUploadFiles}
							/>

							{isBuilder && projectId && (
								<>
									<Button
										variant="secondary"
										size="sm"
										disabled={uploading || revisionUploading}
										onClick={() =>
											document.getElementById(revisionInputId)?.click()
										}
									>
										{revisionUploading ? (
											<Loader2 className="mr-1 h-4 w-4 animate-spin" />
										) : (
											<RotateCw className="mr-1 h-4 w-4" />
										)}
										New Revision
									</Button>
									<input
										id={revisionInputId}
										type="file"
										multiple
										className="hidden"
										accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.dwg,.xlsx,.xls"
										onChange={handleRevisionFileSelect}
									/>
								</>
							)}
						</div>
					</div>
				</CardHeader>
				<CardContent>
					{documents.length === 0 ? (
						<p className="py-4 text-center text-muted-foreground text-sm">
							No documents yet. Upload files or contracts will appear
							automatically when a bid is accepted.
						</p>
					) : (
						<Tabs defaultValue={defaultTab}>
							<TabsList className="grid w-full grid-cols-6">
								{tabDefinitions.map((tab) => {
									const count = grouped[tab.key].length;
									const Icon = tab.icon;
									return (
										<TabsTrigger
											key={tab.key}
											value={tab.key}
											className="gap-1 text-xs"
										>
											<Icon className="h-3.5 w-3.5" />
											{tab.label}
											{count > 0 && (
												<Badge
													variant="secondary"
													className="ml-1 h-4 min-w-4 px-1 text-[10px]"
												>
													{count}
												</Badge>
											)}
										</TabsTrigger>
									);
								})}
							</TabsList>
							{tabDefinitions.map((tab) => (
								<TabsContent key={tab.key} value={tab.key} className="mt-3">
									<DocumentList
										documents={grouped[tab.key]}
										isBuilder={isBuilder}
										removing={removing}
										onRemove={setDeleteConfirmDoc}
									/>
								</TabsContent>
							))}
						</Tabs>
					)}
				</CardContent>
			</Card>

			{/* Delete confirmation dialog */}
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
							Are you sure you want to remove &quot;
							{deleteConfirmDoc?.document_name}&quot; from this job? This action
							cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
							onClick={() => {
								if (deleteConfirmDoc) {
									handleRemove(deleteConfirmDoc.id);
									setDeleteConfirmDoc(null);
								}
							}}
						>
							Remove
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* Revision target picker dialog */}
			<Dialog open={revisionDialogOpen} onOpenChange={setRevisionDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Upload Revision</DialogTitle>
						<DialogDescription>
							Select which document this revision supersedes. The new file will
							replace it across all jobs.
						</DialogDescription>
					</DialogHeader>
					{!hasRevisionTargets ? (
						<p className="py-4 text-muted-foreground text-sm">
							No current plans or schedules found at the project level. Upload
							the document as a new file instead.
						</p>
					) : (
						<div className="space-y-3">
							<Select
								value={revisionTargetId}
								onValueChange={setRevisionTargetId}
							>
								<SelectTrigger>
									<SelectValue placeholder="Select document to revise" />
								</SelectTrigger>
								<SelectContent>
									{allRevisionDocs.map((doc) => (
										<SelectItem key={doc.id} value={doc.id}>
											{doc.name} {doc.version ? `(v${doc.version})` : ""} —{" "}
											{doc.type === "plan" ? "Plan" : "Schedule"}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<p className="text-muted-foreground text-xs">
								Uploading: {revisionPendingFiles.map((f) => f.name).join(", ")}
							</p>
						</div>
					)}
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => {
								setRevisionDialogOpen(false);
								setRevisionPendingFiles([]);
							}}
						>
							Cancel
						</Button>
						<Button
							onClick={handleConfirmRevision}
							disabled={!hasRevisionTargets || !revisionTargetId}
						>
							<RotateCw className="mr-2 h-4 w-4" />
							Upload Revision
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}

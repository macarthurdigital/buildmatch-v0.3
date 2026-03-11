"use client";

import { format } from "date-fns";
import {
	ArrowLeft,
	File,
	FileText,
	FolderOpen,
	FolderPlus,
	Loader2,
	MoreHorizontal,
	Trash2,
	Upload,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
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
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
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

interface DepotFolder {
	id: string;
	job_id: string;
	name: string;
	parent_folder_id: string | null;
	created_by: string;
	owner_type: string;
	created_at: string;
}

interface DepotFile {
	id: string;
	job_id: string;
	folder_id: string | null;
	name: string;
	url: string;
	file_size: number | null;
	file_type: string | null;
	uploaded_by: string;
	owner_type: string;
	created_at: string;
}

interface JobDepositoryProps {
	jobId: string;
	ownerType: "builder" | "subcontractor";
}

function formatFileSize(bytes: number | null): string {
	if (!bytes) return "-";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function JobDepository({
	jobId,
	ownerType,
}: JobDepositoryProps) {
	const { profile } = useAuth();
	const [folders, setFolders] = useState<DepotFolder[]>([]);
	const [files, setFiles] = useState<DepotFile[]>([]);
	const [loading, setLoading] = useState(true);
	const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
	const [folderPath, setFolderPath] = useState<
		{ id: string | null; name: string }[]
	>([{ id: null, name: "Root" }]);
	const [uploading, setUploading] = useState(false);
	const [showNewFolderDialog, setShowNewFolderDialog] = useState(false);
	const [newFolderName, setNewFolderName] = useState("");
	const [creatingFolder, setCreatingFolder] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<{
		type: "file" | "folder";
		id: string;
		name: string;
	} | null>(null);
	const [deleting, setDeleting] = useState(false);

	const DEFAULT_FOLDERS: Record<string, string[]> = {
		builder: [
			"Contracts & Agreements",
			"Invoices & Payments",
			"Plans & Drawings",
			"Safety & Compliance",
			"Client Reports",
		],
		subcontractor: [
			"Contracts & Agreements",
			"Invoices & Payments",
			"Plans & Drawings",
			"Safety & Compliance",
			"Timesheets",
		],
	};

	// Subfolders to auto-create inside specific parent folders
	const DEFAULT_SUBFOLDERS: Record<string, string[]> = {
		"Plans & Drawings": ["Old Versions"],
	};

	const ensureDefaultFolders = useCallback(async () => {
		if (!profile) return;
		try {
			const { data: existing } = await supabase
				.from("job_depot_folders")
				.select("id, name, parent_folder_id")
				.eq("job_id", jobId)
				.eq("owner_type", ownerType);

			const rootFolders = (existing || []).filter((f) => !f.parent_folder_id);
			const existingNames = new Set(rootFolders.map((f) => f.name));
			const defaults = DEFAULT_FOLDERS[ownerType] || [];
			const missing = defaults.filter((name) => !existingNames.has(name));

			if (missing.length > 0) {
				const rows = missing.map((name) => ({
					job_id: jobId,
					name,
					parent_folder_id: null,
					created_by: profile.id,
					owner_type: ownerType,
				}));
				await supabase.from("job_depot_folders").insert(rows);
			}

			// Re-fetch to get IDs for subfolder creation
			const { data: allFolders } = await supabase
				.from("job_depot_folders")
				.select("id, name, parent_folder_id")
				.eq("job_id", jobId)
				.eq("owner_type", ownerType);

			const folders = allFolders || [];
			const subFolderInserts: {
				job_id: string;
				name: string;
				parent_folder_id: string;
				created_by: string;
				owner_type: string;
			}[] = [];

			for (const [parentName, subNames] of Object.entries(DEFAULT_SUBFOLDERS)) {
				const parent = folders.find(
					(f) => f.name === parentName && !f.parent_folder_id,
				);
				if (!parent) continue;
				const existingSubs = folders
					.filter((f) => f.parent_folder_id === parent.id)
					.map((f) => f.name);
				for (const subName of subNames) {
					if (!existingSubs.includes(subName)) {
						subFolderInserts.push({
							job_id: jobId,
							name: subName,
							parent_folder_id: parent.id,
							created_by: profile.id,
							owner_type: ownerType,
						});
					}
				}
			}

			if (subFolderInserts.length > 0) {
				await supabase.from("job_depot_folders").insert(subFolderInserts);
			}
		} catch (error) {
			logger.error("Error creating default folders:", error);
		}
	}, [jobId, ownerType, profile]);

	const fetchContents = useCallback(async () => {
		try {
			let foldersQuery = supabase
				.from("job_depot_folders")
				.select("*")
				.eq("job_id", jobId)
				.eq("owner_type", ownerType)
				.order("name");

			let filesQuery = supabase
				.from("job_depot_files")
				.select("*")
				.eq("job_id", jobId)
				.eq("owner_type", ownerType)
				.order("created_at", { ascending: false });

			if (currentFolderId) {
				foldersQuery = foldersQuery.eq("parent_folder_id", currentFolderId);
				filesQuery = filesQuery.eq("folder_id", currentFolderId);
			} else {
				foldersQuery = foldersQuery.is("parent_folder_id", null);
				filesQuery = filesQuery.is("folder_id", null);
			}

			const [foldersRes, filesRes] = await Promise.all([
				foldersQuery,
				filesQuery,
			]);
			setFolders(foldersRes.data || []);
			setFiles(filesRes.data || []);
		} catch (error) {
			logger.error("Error fetching depot contents:", error);
		} finally {
			setLoading(false);
		}
	}, [jobId, ownerType, currentFolderId]);

	useEffect(() => {
		setLoading(true);
		ensureDefaultFolders().then(() => fetchContents());
	}, [ensureDefaultFolders, fetchContents]);

	const navigateToFolder = (folderId: string, folderName: string) => {
		setCurrentFolderId(folderId);
		setFolderPath((prev) => [...prev, { id: folderId, name: folderName }]);
	};

	const navigateBack = (targetIndex: number) => {
		const newPath = folderPath.slice(0, targetIndex + 1);
		setFolderPath(newPath);
		setCurrentFolderId(newPath[newPath.length - 1].id);
	};

	const handleCreateFolder = async () => {
		if (!profile || !newFolderName.trim()) return;
		setCreatingFolder(true);
		try {
			const { error } = await supabase.from("job_depot_folders").insert({
				job_id: jobId,
				name: newFolderName.trim(),
				parent_folder_id: currentFolderId,
				created_by: profile.id,
				owner_type: ownerType,
			});
			if (error) throw error;
			toast.success("Folder created");
			setNewFolderName("");
			setShowNewFolderDialog(false);
			fetchContents();
		} catch (error) {
			logger.error("Error creating folder:", error);
			toast.error("Failed to create folder");
		} finally {
			setCreatingFolder(false);
		}
	};

	const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
		if (!profile || !e.target.files?.length) return;
		const fileList = Array.from(e.target.files);

		for (const file of fileList) {
			const validation = validateFile(file, "documents");
			if (!validation.valid) {
				toast.error(validation.error || "Invalid file");
				return;
			}
		}

		setUploading(true);
		try {
			for (const file of fileList) {
				const filePath = `${profile.user_id}/${jobId}/${Date.now()}-${file.name}`;
				const { error: uploadError } = await supabase.storage
					.from("job-depot-files")
					.upload(filePath, file);
				if (uploadError) throw uploadError;

				const { data: urlData } = supabase.storage
					.from("job-depot-files")
					.getPublicUrl(filePath);

				const { error: dbError } = await supabase
					.from("job_depot_files")
					.insert({
						job_id: jobId,
						folder_id: currentFolderId,
						name: file.name,
						url: urlData.publicUrl,
						file_size: file.size,
						file_type: file.type,
						uploaded_by: profile.id,
						owner_type: ownerType,
					});
				if (dbError) throw dbError;
			}
			toast.success(`${fileList.length} file(s) uploaded`);
			fetchContents();
		} catch (error) {
			logger.error("Error uploading files:", error);
			toast.error("Failed to upload files");
		} finally {
			setUploading(false);
			e.target.value = "";
		}
	};

	const handleDelete = async () => {
		if (!deleteTarget) return;
		setDeleting(true);
		try {
			if (deleteTarget.type === "folder") {
				const { error } = await supabase
					.from("job_depot_folders")
					.delete()
					.eq("id", deleteTarget.id);
				if (error) throw error;
			} else {
				const { error } = await supabase
					.from("job_depot_files")
					.delete()
					.eq("id", deleteTarget.id);
				if (error) throw error;
			}
			toast.success(
				`${deleteTarget.type === "folder" ? "Folder" : "File"} deleted`,
			);
			setDeleteTarget(null);
			fetchContents();
		} catch (error) {
			logger.error("Error deleting:", error);
			toast.error("Failed to delete");
		} finally {
			setDeleting(false);
		}
	};

	const getFileIcon = (fileType: string | null) => {
		if (!fileType) return File;
		if (fileType.startsWith("image/")) return File;
		return FileText;
	};

	return (
		<>
			<Card>
				<CardHeader>
					<div className="flex items-center justify-between">
						<div>
							<CardTitle className="flex items-center gap-2 text-lg">
								<FolderOpen className="h-5 w-5" />
								Document Depository
							</CardTitle>
							<CardDescription>
								Manage files and folders for this job
							</CardDescription>
						</div>
						<div className="flex items-center gap-2">
							<Button
								variant="outline"
								size="sm"
								onClick={() => setShowNewFolderDialog(true)}
							>
								<FolderPlus className="mr-1 h-4 w-4" />
								New Folder
							</Button>
							<Button
								variant="outline"
								size="sm"
								disabled={uploading}
								onClick={() =>
									document.getElementById(`depot-upload-${ownerType}`)?.click()
								}
							>
								{uploading ? (
									<Loader2 className="mr-1 h-4 w-4 animate-spin" />
								) : (
									<Upload className="mr-1 h-4 w-4" />
								)}
								Upload Files
							</Button>
							<input
								id={`depot-upload-${ownerType}`}
								type="file"
								multiple
								className="hidden"
								onChange={handleUploadFiles}
							/>
						</div>
					</div>
				</CardHeader>
				<CardContent>
					{/* Breadcrumb navigation */}
					{folderPath.length > 1 && (
						<div className="mb-3 flex items-center gap-1 text-sm">
							{folderPath.map((crumb, index) => (
								<span key={index} className="flex items-center gap-1">
									{index > 0 && (
										<span className="text-muted-foreground">/</span>
									)}
									<button
										onClick={() => navigateBack(index)}
										className={`hover:underline ${index === folderPath.length - 1 ? "font-medium text-foreground" : "text-muted-foreground"}`}
									>
										{crumb.name}
									</button>
								</span>
							))}
						</div>
					)}

					{loading ? (
						<div className="flex items-center justify-center py-8">
							<Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
						</div>
					) : folders.length === 0 && files.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground text-sm">
							No files or folders yet. Create a folder or upload files to get
							started.
						</p>
					) : (
						<div className="overflow-hidden rounded-lg border">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead className="w-[40%]">Name</TableHead>
										<TableHead>Type</TableHead>
										<TableHead>Size</TableHead>
										<TableHead>Created At</TableHead>
										<TableHead className="w-10" />
									</TableRow>
								</TableHeader>
								<TableBody>
									{folders.map((folder) => (
										<TableRow
											key={folder.id}
											className="cursor-pointer hover:bg-muted/50"
											onClick={() => navigateToFolder(folder.id, folder.name)}
										>
											<TableCell>
												<div className="flex items-center gap-2">
													<FolderOpen className="h-4 w-4 text-accent-foreground" />
													<span className="font-medium">{folder.name}</span>
												</div>
											</TableCell>
											<TableCell className="text-muted-foreground">
												Folder
											</TableCell>
											<TableCell className="text-muted-foreground">-</TableCell>
											<TableCell className="text-muted-foreground text-sm">
												{format(new Date(folder.created_at), "dd/MM/yy h:mm a")}
											</TableCell>
											<TableCell>
												<DropdownMenu>
													<DropdownMenuTrigger
														asChild
														onClick={(e) => e.stopPropagation()}
													>
														<Button
															variant="ghost"
															size="sm"
															className="h-7 w-7 p-0"
														>
															<MoreHorizontal className="h-4 w-4" />
														</Button>
													</DropdownMenuTrigger>
													<DropdownMenuContent align="end">
														<DropdownMenuItem
															className="text-destructive"
															onClick={(e) => {
																e.stopPropagation();
																setDeleteTarget({
																	type: "folder",
																	id: folder.id,
																	name: folder.name,
																});
															}}
														>
															<Trash2 className="mr-2 h-4 w-4" />
															Delete Folder
														</DropdownMenuItem>
													</DropdownMenuContent>
												</DropdownMenu>
											</TableCell>
										</TableRow>
									))}
									{files.map((file) => {
										const Icon = getFileIcon(file.file_type);
										return (
											<TableRow key={file.id}>
												<TableCell>
													<a
														href={file.url}
														target="_blank"
														rel="noopener noreferrer"
														className="flex items-center gap-2 hover:underline"
													>
														<Icon className="h-4 w-4 text-muted-foreground" />
														<span className="font-medium">{file.name}</span>
													</a>
												</TableCell>
												<TableCell className="text-muted-foreground">
													File
												</TableCell>
												<TableCell className="text-muted-foreground">
													{formatFileSize(file.file_size)}
												</TableCell>
												<TableCell className="text-muted-foreground text-sm">
													{format(new Date(file.created_at), "dd/MM/yy h:mm a")}
												</TableCell>
												<TableCell>
													<DropdownMenu>
														<DropdownMenuTrigger asChild>
															<Button
																variant="ghost"
																size="sm"
																className="h-7 w-7 p-0"
															>
																<MoreHorizontal className="h-4 w-4" />
															</Button>
														</DropdownMenuTrigger>
														<DropdownMenuContent align="end">
															<DropdownMenuItem
																className="text-destructive"
																onClick={() =>
																	setDeleteTarget({
																		type: "file",
																		id: file.id,
																		name: file.name,
																	})
																}
															>
																<Trash2 className="mr-2 h-4 w-4" />
																Delete File
															</DropdownMenuItem>
														</DropdownMenuContent>
													</DropdownMenu>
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

			{/* New Folder Dialog */}
			<Dialog open={showNewFolderDialog} onOpenChange={setShowNewFolderDialog}>
				<DialogContent className="sm:max-w-sm">
					<DialogHeader>
						<DialogTitle>New Folder</DialogTitle>
					</DialogHeader>
					<Input
						placeholder="Folder name"
						value={newFolderName}
						onChange={(e) => setNewFolderName(e.target.value)}
						onKeyDown={(e) => e.key === "Enter" && handleCreateFolder()}
					/>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setShowNewFolderDialog(false)}
						>
							Cancel
						</Button>
						<Button
							onClick={handleCreateFolder}
							disabled={creatingFolder || !newFolderName.trim()}
						>
							{creatingFolder && (
								<Loader2 className="mr-1 h-4 w-4 animate-spin" />
							)}
							Create
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Delete Confirmation */}
			<AlertDialog
				open={!!deleteTarget}
				onOpenChange={(open) => {
					if (!open) setDeleteTarget(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							Delete {deleteTarget?.type === "folder" ? "Folder" : "File"}
						</AlertDialogTitle>
						<AlertDialogDescription>
							Are you sure you want to delete &quot;{deleteTarget?.name}&quot;?
							{deleteTarget?.type === "folder" &&
								" All files and subfolders within will also be deleted."}{" "}
							This action cannot be undone.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
							onClick={handleDelete}
							disabled={deleting}
						>
							{deleting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
							Delete
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}

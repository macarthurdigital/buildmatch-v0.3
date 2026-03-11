"use client";

import type { ReactNode } from "react";
import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { projectKeys } from "@/lib/query-keys";
import { useAuth } from "@/hooks/useAuth";
import { useSignedUrlCached } from "@/hooks/useSignedUrlCached";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
	Calendar,
	ExternalLink,
	FileText,
	Loader2,
	RotateCw,
	Upload,
} from "lucide-react";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { validateFile } from "@/lib/fileValidation";

const STORAGE_URL_PATTERN = /\/storage\/v1\/object\/public\//;
const STALE_TIME_MS = 60 * 1000;
const PLAN_ACCEPT = ".pdf,.doc,.docx,.dwg,.jpg,.jpeg,.png,.webp,.gif";
const SCHEDULE_ACCEPT = ".pdf,.doc,.docx,.xlsx,.xls";

interface JobDocumentAssignment {
	id: string;
	job_id: string;
	document_id: string;
	document_name: string;
	document_url: string;
	document_type: string;
	assigned_at: string;
}

interface JobPlansAndSchedulesSectionProps {
	jobId: string;
	className?: string;
	/** When true, show Upload and New revision buttons (builder only). */
	isBuilder?: boolean;
	onRefresh?: () => void;
}

function DocumentLink({
	url,
	className,
	children,
}: {
	url: string;
	className?: string;
	children: ReactNode;
}) {
	const isStorageUrl = STORAGE_URL_PATTERN.test(url);
	const { signedUrl } = useSignedUrlCached(isStorageUrl ? url : null);
	const href = isStorageUrl ? (signedUrl ?? url) : url;
	return (
		<a href={href} target="_blank" rel="noopener noreferrer" className={className}>
			{children}
		</a>
	);
}

export function JobPlansAndSchedulesSection({
	jobId,
	className,
	isBuilder = false,
	onRefresh,
}: JobPlansAndSchedulesSectionProps) {
	const queryClient = useQueryClient();
	const { user, profile } = useAuth();
	const [uploading, setUploading] = useState(false);
	const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
	const [revisionTargetId, setRevisionTargetId] = useState<string | null>(null);
	const [revisionFile, setRevisionFile] = useState<File | null>(null);
	const uploadPlanInputRef = useRef<HTMLInputElement>(null);
	const uploadScheduleInputRef = useRef<HTMLInputElement>(null);
	const revisionFileInputRef = useRef<HTMLInputElement>(null);

	const { data: documents = [], isLoading } = useQuery({
		queryKey: projectKeys.jobDocumentAssignments(jobId),
		queryFn: async () => {
			const { data, error } = await supabase
				.from("job_document_assignments")
				.select("*")
				.eq("job_id", jobId)
				.order("assigned_at", { ascending: false });
			if (error) throw error;
			return (data ?? []) as JobDocumentAssignment[];
		},
		enabled: !!jobId,
		staleTime: STALE_TIME_MS,
	});

	const plansAndSchedules = documents.filter((d) =>
		["plan", "schedule"].includes(d.document_type),
	);

	const uploadFileToStorage = async (
		file: File,
		documentType: "plan" | "schedule",
	): Promise<string | null> => {
		if (!user) return null;
		const validation = validateFile(file, "documents");
		if (!validation.valid) {
			toast.error(validation.error ?? "Invalid file");
			return null;
		}
		const ext = file.name.split(".").pop() ?? "pdf";
		const path = `${user.id}/job-${jobId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
		const { data, error } = await supabase.storage
			.from("project-documents")
			.upload(path, file);
		if (error) {
			logger.error("Error uploading file:", error);
			toast.error("Failed to upload file");
			return null;
		}
		const { data: urlData } = supabase.storage
			.from("project-documents")
			.getPublicUrl(data.path);
		return urlData.publicUrl;
	};

	const handleUpload = async (
		files: FileList | null,
		documentType: "plan" | "schedule",
	) => {
		if (!files?.length || !profile) return;
		setUploading(true);
		try {
			for (let i = 0; i < files.length; i++) {
				const file = files[i];
				const url = await uploadFileToStorage(file, documentType);
				if (url) {
					const { error } = await supabase.from("job_document_assignments").insert({
						job_id: jobId,
						document_id: crypto.randomUUID(),
						document_name: file.name,
						document_url: url,
						document_type: documentType,
						assigned_by: profile.id,
					});
					if (error) throw error;
					toast.success(`"${file.name}" added`);
				}
			}
			queryClient.invalidateQueries({ queryKey: projectKeys.jobDocumentAssignments(jobId) });
			onRefresh?.();
		} catch (e) {
			logger.error("Error adding document:", e);
			toast.error("Failed to add document");
		} finally {
			setUploading(false);
		}
	};

	const openRevisionDialog = () => {
		setRevisionTargetId(plansAndSchedules[0]?.id ?? null);
		setRevisionFile(null);
		revisionFileInputRef.current?.click();
	};

	const handleRevisionFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (file) {
			setRevisionFile(file);
			setRevisionDialogOpen(true);
		}
		e.target.value = "";
	};

	const submitRevision = async () => {
		if (!revisionFile || !revisionTargetId || !profile) return;
		const target = plansAndSchedules.find((d) => d.id === revisionTargetId);
		if (!target) return;
		setUploading(true);
		try {
			const url = await uploadFileToStorage(
				revisionFile,
				target.document_type as "plan" | "schedule",
			);
			if (!url) return;
			const { error } = await supabase
				.from("job_document_assignments")
				.update({
					document_name: revisionFile.name,
					document_url: url,
				})
				.eq("id", revisionTargetId);
			if (error) throw error;
			toast.success("Revision uploaded");
			queryClient.invalidateQueries({ queryKey: projectKeys.jobDocumentAssignments(jobId) });
			onRefresh?.();
			setRevisionDialogOpen(false);
			setRevisionFile(null);
			setRevisionTargetId(null);
		} catch (e) {
			logger.error("Error uploading revision:", e);
			toast.error("Failed to upload revision");
		} finally {
			setUploading(false);
		}
	};

	const uploadArea = isBuilder && (
		<div className="min-w-0 overflow-hidden rounded-lg border-2 border-dashed p-3 sm:p-4 text-center space-y-2">
			<p className="text-muted-foreground text-[10px] sm:text-xs">
				Upload plans or schedules for this job
			</p>
			<div className="flex flex-wrap items-center justify-center gap-2">
				<Button
					variant="outline"
					size="sm"
					disabled={uploading}
					className="w-full sm:w-auto"
					onClick={() => uploadPlanInputRef.current?.click()}
				>
					{uploading ? (
						<Loader2 className="h-4 w-4 shrink-0 animate-spin" />
					) : (
						<Upload className="h-4 w-4 shrink-0" />
					)}
					<span className="ml-2 truncate">Upload plan</span>
				</Button>
				<input
					ref={uploadPlanInputRef}
					type="file"
					className="hidden"
					accept={PLAN_ACCEPT}
					multiple
					onChange={(e) => handleUpload(e.target.files, "plan")}
				/>
				<Button
					variant="outline"
					size="sm"
					disabled={uploading}
					className="w-full sm:w-auto"
					onClick={() => uploadScheduleInputRef.current?.click()}
				>
					{uploading ? (
						<Loader2 className="h-4 w-4 shrink-0 animate-spin" />
					) : (
						<Upload className="h-4 w-4 shrink-0" />
					)}
					<span className="ml-2 truncate">Upload schedule</span>
				</Button>
				<input
					ref={uploadScheduleInputRef}
					type="file"
					className="hidden"
					accept={SCHEDULE_ACCEPT}
					multiple
					onChange={(e) => handleUpload(e.target.files, "schedule")}
				/>
				{plansAndSchedules.length > 0 && (
					<Button
						variant="secondary"
						size="sm"
						disabled={uploading}
						className="w-full sm:w-auto"
						onClick={openRevisionDialog}
					>
						<RotateCw className="h-4 w-4 shrink-0" />
						<span className="ml-2 truncate">New revision</span>
					</Button>
				)}
				<input
					ref={revisionFileInputRef}
					type="file"
					className="hidden"
					accept={`${PLAN_ACCEPT},${SCHEDULE_ACCEPT}`}
					onChange={handleRevisionFileSelect}
				/>
			</div>
		</div>
	);

	if (isLoading) {
		return (
			<Card className={className}>
				<CardContent className="flex items-center justify-center py-6">
					<Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
				</CardContent>
			</Card>
		);
	}

	return (
		<>
			<Card className={className}>
				<CardHeader>
					<CardTitle className="text-lg">Plans & Schedules</CardTitle>
					<CardDescription>
						Use these when pricing or reviewing scope.
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					{uploadArea}
					{plansAndSchedules.length === 0 ? (
						<p className="text-sm text-muted-foreground">
							No plans or schedules assigned.
						</p>
					) : (
						<div className="space-y-2">
							{plansAndSchedules.map((doc) => {
								const isSchedule = doc.document_type === "schedule";
								const Icon = isSchedule ? Calendar : FileText;
								const label = isSchedule ? "Schedule" : "Plan";
								return (
									<div
										key={doc.id}
										className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
									>
										<Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
										<div className="min-w-0 flex-1">
											<DocumentLink
												url={doc.document_url}
												className="block truncate text-sm font-medium hover:underline"
											>
												{doc.document_name}
											</DocumentLink>
											<p className="text-xs text-muted-foreground">{label}</p>
										</div>
										<DocumentLink
											url={doc.document_url}
											className="shrink-0 rounded p-1 hover:bg-muted"
										>
											<ExternalLink className="h-4 w-4 text-muted-foreground" />
										</DocumentLink>
									</div>
								);
							})}
						</div>
					)}
				</CardContent>
			</Card>

			<Dialog open={revisionDialogOpen} onOpenChange={setRevisionDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>New revision</DialogTitle>
						<DialogDescription>
							Replace an existing plan or schedule with an updated file. Select which document to replace.
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-3 py-2">
						<label className="text-sm font-medium">Replace document</label>
						<Select
							value={revisionTargetId ?? ""}
							onValueChange={(v) => setRevisionTargetId(v || null)}
						>
							<SelectTrigger className="w-full">
								<SelectValue placeholder="Select document" />
							</SelectTrigger>
							<SelectContent>
								{plansAndSchedules.map((d) => (
									<SelectItem key={d.id} value={d.id}>
										{d.document_name} ({d.document_type === "schedule" ? "Schedule" : "Plan"})
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						{revisionFile && (
							<p className="text-sm text-muted-foreground">
								New file: {revisionFile.name}
							</p>
						)}
					</div>
					<DialogFooter>
						<Button variant="outline" onClick={() => setRevisionDialogOpen(false)}>
							Cancel
						</Button>
						<Button
							onClick={submitRevision}
							disabled={!revisionFile || !revisionTargetId || uploading}
						>
							{uploading ? (
								<Loader2 className="h-4 w-4 animate-spin" />
							) : (
								"Upload revision"
							)}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}

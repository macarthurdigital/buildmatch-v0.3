"use client";

import { format } from "date-fns";
import {
	Building2,
	Calendar,
	ExternalLink,
	FileCheck,
	FileText,
	FolderOpen,
	Image as ImageIcon,
	Loader2,
	Map,
	Trash2,
	Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import ContractsSection from "@/components/contracts/ContractsSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";
import type { ProjectDocument } from "@/lib/projectTypes";

interface UploadedDocument {
	id: string;
	name: string;
	url: string;
	file_type: string;
	category: "plan" | "schedule" | "photo" | "receipt" | "document";
	created_at: string;
}

interface SubcontractorDocumentsTabProps {
	jobId: string;
	projectId?: string | null;
	projectName: string;
	readOnly?: boolean;
}

export default function SubcontractorDocumentsTab({
	jobId,
	projectId,
	projectName,
	readOnly = false,
}: SubcontractorDocumentsTabProps) {
	const { profile } = useAuth();
	const [documents, setDocuments] = useState<UploadedDocument[]>([]);
	const [loading, setLoading] = useState(true);
	const [uploading, setUploading] = useState(false);

	// Builder's documents (from project-level JSONB + job_document_assignments)
	const [builderPlans, setBuilderPlans] = useState<ProjectDocument[]>([]);
	const [builderSchedules, setBuilderSchedules] = useState<ProjectDocument[]>(
		[],
	);

	// Timesheet receipts (from time_logs.attachments)
	const [timesheetReceipts, setTimesheetReceipts] = useState<
		UploadedDocument[]
	>([]);

	useEffect(() => {
		fetchDocuments();
		fetchBuilderDocs();
		fetchTimesheetReceipts();
	}, [jobId, projectId]);

	const fetchDocuments = async () => {
		try {
			// sub_project_documents exists in DB but is not in generated types
			const { data, error } = await (supabase as any)
				.from("sub_project_documents")
				.select("*")
				.eq("job_id", jobId)
				.order("created_at", { ascending: false });

			if (error) throw error;
			setDocuments((data || []) as unknown as UploadedDocument[]);
		} catch (error) {
			logger.error("Error fetching documents:", error);
		} finally {
			setLoading(false);
		}
	};

	const fetchTimesheetReceipts = async () => {
		if (!profile?.id) return;
		try {
			const { data, error } = await supabase
				.from("time_logs")
				.select("id, attachments, work_date, description")
				.eq("job_id", jobId)
				.eq("subcontractor_id", profile.id)
				.not("attachments", "eq", "{}");

			if (error) throw error;

			const receiptsFromTimesheets: UploadedDocument[] = [];
			for (const log of data || []) {
				const attachments = (log.attachments as string[]) || [];
				for (let i = 0; i < attachments.length; i++) {
					const url = attachments[i];
					const fileName = decodeURIComponent(
						url.split("/").pop() || "Receipt",
					);
					// Strip timestamp prefix if present (e.g. "1769757599203-timesheet.pdf")
					const cleanName = fileName.replace(/^\d+-/, "");
					const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(cleanName);
					receiptsFromTimesheets.push({
						id: `tl-${log.id}-${i}`,
						name: cleanName,
						url,
						file_type: isImage ? "image/jpeg" : "application/pdf",
						category: "receipt",
						created_at: log.work_date,
					});
				}
			}
			setTimesheetReceipts(receiptsFromTimesheets);
		} catch (error) {
			logger.error("Error fetching timesheet receipts:", error);
		}
	};

	const fetchBuilderDocs = async () => {
		try {
			// 1. Fetch job-level document assignments (plans/schedules assigned by builder to this job)
			const { data: assignments, error: assignError } = await supabase
				.from("job_document_assignments")
				.select("*")
				.eq("job_id", jobId);

			if (assignError) throw assignError;

			const assignedPlans: ProjectDocument[] = [];
			const assignedSchedules: ProjectDocument[] = [];

			for (const a of assignments || []) {
				const doc: ProjectDocument = {
					id: a.document_id,
					name: a.document_name,
					url: a.document_url,
					type: a.document_type === "schedule" ? "schedule" : "plan",
					uploaded_at: a.assigned_at,
				};
				if (a.document_type === "schedule") {
					assignedSchedules.push(doc);
				} else if (a.document_type === "plan") {
					assignedPlans.push(doc);
				}
			}

			// 2. Also fetch project-level JSONB docs if project exists
			let projectPlans: ProjectDocument[] = [];
			let projectSchedules: ProjectDocument[] = [];

			if (projectId) {
				const { data, error } = await supabase
					.from("builder_projects")
					.select("plans, schedules")
					.eq("id", projectId)
					.single();

				if (!error && data) {
					const plans = (Array.isArray(data.plans)
						? data.plans
						: []) as unknown as ProjectDocument[];
					const schedules = (Array.isArray(data.schedules)
						? data.schedules
						: []) as unknown as ProjectDocument[];
					projectPlans = plans.filter((d) => d.is_current !== false);
					projectSchedules = schedules.filter((d) => d.is_current !== false);
				}
			}

			// 3. Merge, deduplicating by document id
			const seenIds = new Set<string>();
			const mergePlans: ProjectDocument[] = [];
			const mergeSchedules: ProjectDocument[] = [];

			for (const doc of [...assignedPlans, ...projectPlans]) {
				if (!seenIds.has(doc.id)) {
					seenIds.add(doc.id);
					mergePlans.push(doc);
				}
			}
			for (const doc of [...assignedSchedules, ...projectSchedules]) {
				if (!seenIds.has(doc.id)) {
					seenIds.add(doc.id);
					mergeSchedules.push(doc);
				}
			}

			setBuilderPlans(mergePlans);
			setBuilderSchedules(mergeSchedules);
		} catch (error) {
			logger.error("Error fetching builder docs:", error);
		}
	};

	const handleUpload = async (
		e: React.ChangeEvent<HTMLInputElement>,
		category: "plan" | "schedule" | "photo" | "receipt",
	) => {
		const files = e.target.files;
		if (!files || !profile?.id) return;

		setUploading(true);
		try {
			for (const file of Array.from(files)) {
				const validation = validateFile(
					file,
					category === "photo" ? "images" : "documents",
				);
				if (!validation.valid) {
					toast.error(`${file.name}: ${validation.error}`);
					continue;
				}

				const fileExt = file.name.split(".").pop();
				const filePath = `sub-projects/${jobId}/${profile.id}/${category}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

				const { data: uploadData, error: uploadError } = await supabase.storage
					.from("job-attachments")
					.upload(filePath, file);

				if (uploadError) throw uploadError;

				const { data: urlData } = supabase.storage
					.from("job-attachments")
					.getPublicUrl(uploadData.path);

				const { error: insertError } = await (supabase as any)
					.from("sub_project_documents")
					.insert({
						subcontractor_id: profile.id,
						job_id: jobId,
						name: file.name,
						url: urlData.publicUrl,
						file_type: file.type,
						category,
					});

				if (insertError) throw insertError;
			}

			toast.success("File(s) uploaded successfully");
			fetchDocuments();
		} catch (error) {
			logger.error("Error uploading:", error);
			toast.error("Failed to upload file");
		} finally {
			setUploading(false);
			e.target.value = "";
		}
	};

	const handleDelete = async (doc: UploadedDocument) => {
		if (!confirm("Delete this document?")) return;

		try {
			const { error } = await (supabase as any)
				.from("sub_project_documents")
				.delete()
				.eq("id", doc.id);

			if (error) throw error;
			toast.success("Document deleted");
			fetchDocuments();
		} catch (error) {
			logger.error("Error deleting:", error);
			toast.error("Failed to delete document");
		}
	};

	const plans = documents.filter((d) => d.category === "plan");
	const schedules = documents.filter((d) => d.category === "schedule");
	const photos = documents.filter((d) => d.category === "photo");
	const receipts = [
		...documents.filter(
			(d) => d.category === "receipt" || d.category === "document",
		),
		...timesheetReceipts,
	];

	const BuilderDocsList = ({
		docs,
		type,
	}: {
		docs: ProjectDocument[];
		type: string;
	}) => {
		if (docs.length === 0) return null;
		return (
			<div className="mb-4 space-y-2">
				<div className="mb-2 flex items-center gap-2">
					<Building2 className="h-4 w-4 text-muted-foreground" />
					<span className="font-medium text-muted-foreground text-sm">
						Builder's Project {type}
					</span>
				</div>
				{docs.map((doc) => (
					<Card key={doc.id} className="border-dashed">
						<CardContent className="p-3">
							<div className="flex items-center justify-between gap-3">
								<div className="flex min-w-0 items-center gap-3">
									<FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
									<div className="min-w-0">
										<p className="truncate font-medium text-sm">{doc.name}</p>
										<div className="flex items-center gap-2">
											<p className="text-muted-foreground text-xs">
												{format(new Date(doc.uploaded_at), "MMM d, yyyy")}
											</p>
											{doc.version && doc.version > 1 && (
												<Badge variant="outline" className="text-xs">
													v{doc.version}
												</Badge>
											)}
										</div>
									</div>
								</div>
								<Button variant="ghost" size="icon" className="h-8 w-8" asChild>
									<a href={doc.url} target="_blank" rel="noopener noreferrer">
										<ExternalLink className="h-4 w-4" />
									</a>
								</Button>
							</div>
						</CardContent>
					</Card>
				))}
			</div>
		);
	};

	const DocumentList = ({
		items,
		category,
	}: {
		items: UploadedDocument[];
		category: "plan" | "schedule" | "photo" | "receipt";
	}) => (
		<div className="space-y-4">
			{/* Show builder's project-level docs first (read-only) */}
			{category === "plan" && (
				<BuilderDocsList docs={builderPlans} type="Plans" />
			)}
			{category === "schedule" && (
				<BuilderDocsList docs={builderSchedules} type="Schedules" />
			)}

			{/* Sub's own uploads */}
			<div className="flex items-center justify-between">
				<span className="text-muted-foreground text-sm">
					{category === "plan" || category === "schedule" ? "My Uploads" : ""} (
					{items.length} file{items.length !== 1 ? "s" : ""})
				</span>
				{!readOnly && (
					<label>
						<input
							type="file"
							multiple
							accept={category === "photo" ? "image/*,.pdf" : "*"}
							onChange={(e) => handleUpload(e, category)}
							className="hidden"
							disabled={uploading}
						/>
						<Button variant="outline" size="sm" asChild disabled={uploading}>
							<span className="cursor-pointer">
								{uploading ? (
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								) : (
									<Upload className="mr-2 h-4 w-4" />
								)}
								Upload
							</span>
						</Button>
					</label>
				)}
			</div>

			{items.length === 0 ? (
				<Card>
					<CardContent className="py-8 text-center">
						<FolderOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
						<p className="text-muted-foreground text-sm">No files yet</p>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-2">
					{items.map((doc) => (
						<Card key={doc.id}>
							<CardContent className="p-3">
								<div className="flex items-center justify-between gap-3">
									<div className="flex min-w-0 items-center gap-3">
										{doc.file_type?.startsWith("image/") ? (
											<ImageIcon className="h-5 w-5 shrink-0 text-muted-foreground" />
										) : (
											<FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
										)}
										<div className="min-w-0">
											<p className="truncate font-medium text-sm">{doc.name}</p>
											<p className="text-muted-foreground text-xs">
												{format(new Date(doc.created_at), "MMM d, yyyy")}
											</p>
										</div>
									</div>
									<div className="flex items-center gap-1">
										<Button
											variant="ghost"
											size="icon"
											className="h-8 w-8"
											asChild
										>
											<a
												href={doc.url}
												target="_blank"
												rel="noopener noreferrer"
											>
												<ExternalLink className="h-4 w-4" />
											</a>
										</Button>
										{!readOnly && (
											<Button
												variant="ghost"
												size="icon"
												className="h-8 w-8 text-destructive hover:text-destructive"
												onClick={() => handleDelete(doc)}
											>
												<Trash2 className="h-4 w-4" />
											</Button>
										)}
									</div>
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			)}
		</div>
	);

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<div>
				<h3 className="font-semibold text-lg">Documents & Photos</h3>
				<p className="text-muted-foreground text-sm">
					Upload and manage your plans, schedules, photos, and receipts
				</p>
			</div>

			<Tabs defaultValue="plans">
				<TabsList>
					<TabsTrigger value="plans">
						<Map className="mr-1.5 h-4 w-4" />
						Plans ({plans.length + builderPlans.length})
					</TabsTrigger>
					<TabsTrigger value="schedules">
						<Calendar className="mr-1.5 h-4 w-4" />
						Schedules ({schedules.length + builderSchedules.length})
					</TabsTrigger>
					<TabsTrigger value="photos">
						<ImageIcon className="mr-1.5 h-4 w-4" />
						Photos ({photos.length})
					</TabsTrigger>
					<TabsTrigger value="receipts">
						<FileText className="mr-1.5 h-4 w-4" />
						Receipts ({receipts.length})
					</TabsTrigger>
					<TabsTrigger value="contracts">
						<FileCheck className="mr-1.5 h-4 w-4" />
						Contracts
					</TabsTrigger>
				</TabsList>

				<TabsContent value="plans" className="mt-4">
					<DocumentList items={plans} category="plan" />
				</TabsContent>
				<TabsContent value="schedules" className="mt-4">
					<DocumentList items={schedules} category="schedule" />
				</TabsContent>
				<TabsContent value="photos" className="mt-4">
					<DocumentList items={photos} category="photo" />
				</TabsContent>
				<TabsContent value="receipts" className="mt-4">
					<DocumentList items={receipts} category="receipt" />
				</TabsContent>
				<TabsContent value="contracts" className="mt-4">
					<ContractsSection jobId={jobId} />
				</TabsContent>
			</Tabs>
		</div>
	);
}

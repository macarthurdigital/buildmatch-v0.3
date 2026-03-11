"use client";

import { format } from "date-fns";
import {
	AlertTriangle,
	Briefcase,
	Calendar,
	CheckCircle2,
	MapPin,
	Paperclip,
	Send,
	Upload,
	User,
	X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";
import DefectVersionHistory from "./DefectVersionHistory";
import type { Defect } from "./types";

interface DefectDetailSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	defect: Defect | null;
	isBuilder: boolean;
	assigneeName?: string;
	creatorName?: string;
	onUpdated: () => void;
	jobs?: { id: string; title: string }[];
}

const priorityBadge: Record<string, string> = {
	low: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
	medium:
		"bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
	high: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
	critical: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

const statusBadge: Record<string, string> = {
	open: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
	in_progress:
		"bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
	resolved:
		"bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
	closed: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400",
};

export default function DefectDetailSheet({
	open,
	onOpenChange,
	defect,
	isBuilder,
	assigneeName,
	creatorName,
	onUpdated,
	jobs = [],
}: DefectDetailSheetProps) {
	const [status, setStatus] = useState(defect?.status || "open");
	const [resolutionNotes, setResolutionNotes] = useState(
		defect?.resolution_notes || "",
	);
	const [builderNotes, setBuilderNotes] = useState(defect?.builder_notes || "");
	const [saving, setSaving] = useState(false);
	const [publishing, setPublishing] = useState(false);
	const [resolving, setResolving] = useState(false);
	const [planFullscreen, setPlanFullscreen] = useState(false);
	const [selectedJobId, setSelectedJobId] = useState(defect?.job_id || "");
	const [fixEvidenceFiles, setFixEvidenceFiles] = useState<File[]>([]);
	const [uploading, setUploading] = useState(false);
	// Sync state when defect prop changes
	useEffect(() => {
		if (defect) {
			setStatus(defect.status);
			setResolutionNotes(defect.resolution_notes || "");
			setBuilderNotes(defect.builder_notes || "");
			setSelectedJobId(defect.job_id || "");
		}
		setFixEvidenceFiles([]);
	}, [
		defect?.id,
		defect?.status,
		defect?.resolution_notes,
		defect?.builder_notes,
		defect?.job_id,
	]);

	const handleEvidenceFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || []);
		const valid: File[] = [];
		for (const file of files) {
			const validation = validateFile(file, "attachments");
			if (!validation.valid) {
				toast.error(validation.error);
				continue;
			}
			valid.push(file);
		}
		setFixEvidenceFiles((prev) => [...prev, ...valid]);
		e.target.value = "";
	};

	const removeEvidenceFile = (index: number) => {
		setFixEvidenceFiles((prev) => prev.filter((_, i) => i !== index));
	};

	const uploadEvidenceFiles = async (): Promise<string[]> => {
		if (fixEvidenceFiles.length === 0) return [];
		const urls: string[] = [];
		for (const file of fixEvidenceFiles) {
			const ext = file.name.split(".").pop();
			const path = `defect-evidence/${defect!.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
			const { error } = await supabase.storage
				.from("milestone-photos")
				.upload(path, file);
			if (error) throw error;
			const { data: urlData } = supabase.storage
				.from("milestone-photos")
				.getPublicUrl(path);
			urls.push(urlData.publicUrl);
		}
		return urls;
	};

	if (!defect) return null;

	const buildChangeSummary = () => {
		const changes: string[] = [];
		if (status !== defect.status)
			changes.push(`Status → ${status.replace("_", " ")}`);
		if (isBuilder && builderNotes.trim() !== (defect.builder_notes || ""))
			changes.push("Updated builder notes");
		if (
			!isBuilder &&
			resolutionNotes.trim() !== (defect.resolution_notes || "")
		)
			changes.push("Updated resolution notes");
		return changes.length > 0 ? changes.join(", ") : "Saved (no changes)";
	};

	const createVersionSnapshot = async (
		changeSummary: string,
		overrides?: Record<string, any>,
	) => {
		// Get current version count
		const { count } = await supabase
			.from("defect_versions")
			.select("*", { count: "exact", head: true })
			.eq("defect_id", defect.id);

		const versionNumber = (count || 0) + 1;

		await supabase.from("defect_versions").insert({
			defect_id: defect.id,
			version_number: versionNumber,
			changed_by: defect.created_by,
			change_summary: changeSummary,
			status: overrides?.status || status,
			priority: defect.priority,
			title: defect.title,
			description: defect.description,
			builder_notes:
				overrides?.builder_notes !== undefined
					? overrides.builder_notes
					: builderNotes.trim() || null,
			resolution_notes:
				overrides?.resolution_notes !== undefined
					? overrides.resolution_notes
					: resolutionNotes.trim() || null,
			assigned_to: defect.assigned_to,
			job_id: overrides?.job_id || defect.job_id,
			photos: defect.photos,
			published_at: overrides?.published_at || defect.published_at,
		});
	};

	const handleSave = async () => {
		setSaving(true);
		try {
			const statusToSave = status === "fix_attempted" ? "in_progress" : status;
			const updates: Record<string, any> = { status: statusToSave };

			// Upload evidence files if fix attempted
			let evidenceUrls: string[] = [];
			if (
				!isBuilder &&
				status === "fix_attempted" &&
				fixEvidenceFiles.length > 0
			) {
				setUploading(true);
				evidenceUrls = await uploadEvidenceFiles();
				setUploading(false);
				// Append new evidence to existing photos
				const existingPhotos = defect.photos || [];
				updates.photos = [...existingPhotos, ...evidenceUrls];
			}

			if (isBuilder) {
				updates.builder_notes = builderNotes.trim() || null;
				if (status === "resolved") {
					updates.resolved_at = new Date().toISOString();
					updates.resolved_by = defect.created_by;
				}
			} else {
				updates.resolution_notes = resolutionNotes.trim() || null;
			}
			const { error } = await supabase
				.from("project_defects")
				.update(updates)
				.eq("id", defect.id);
			if (error) throw error;

			// Create version snapshot
			const changeSummary =
				status === "fix_attempted"
					? "Subcontractor marked fix attempted"
					: buildChangeSummary();
			await createVersionSnapshot(changeSummary, { status: statusToSave });

			// If sub marked fix attempted, notify the builder
			if (!isBuilder && status === "fix_attempted") {
				try {
					const { data: job } = await supabase
						.from("jobs")
						.select("builder_id, title, profiles!jobs_builder_id_fkey(user_id)")
						.eq("id", defect.job_id!)
						.maybeSingle();

					if (job?.profiles?.user_id) {
						await createNotification({
							userId: job.profiles.user_id,
							type: "job_updated",
							title: "Defect Fix Attempted",
							message: `The subcontractor has attempted to fix the defect "${defect.title}". Please review and mark as resolved if satisfactory.`,
							link: `/builder/jobs/${defect.job_id}`,
							jobId: defect.job_id!,
						});
					}
				} catch (notifErr) {
					logger.error("Error sending fix attempted notification:", notifErr);
				}
			}

			toast.success(
				status === "fix_attempted"
					? "Fix attempt submitted — builder notified"
					: "Defect updated",
			);
			await onUpdated();
			onOpenChange(false);
		} catch (err) {
			logger.error("Error updating defect:", err);
			toast.error("Failed to update defect");
		} finally {
			setSaving(false);
		}
	};

	const handlePublish = async () => {
		if (!selectedJobId) {
			toast.error("Select a job first");
			return;
		}
		setPublishing(true);
		try {
			const publishedAt = new Date().toISOString();
			const { error } = await supabase
				.from("project_defects")
				.update({
					job_id: selectedJobId,
					published_at: publishedAt,
				})
				.eq("id", defect.id);
			if (error) throw error;

			// Create version snapshot for the publish action
			const jobTitle = jobs.find((j) => j.id === selectedJobId)?.title || "job";
			await createVersionSnapshot(`Published to ${jobTitle}`, {
				job_id: selectedJobId,
				published_at: publishedAt,
			});

			// Notify the subcontractor assigned to this job
			try {
				const { data: acceptedBid } = await supabase
					.from("bids")
					.select(
						"subcontractor_id, profiles!bids_subcontractor_id_fkey(user_id)",
					)
					.eq("job_id", selectedJobId)
					.eq("status", "accepted")
					.maybeSingle();

				if (acceptedBid?.profiles?.user_id) {
					await createNotification({
						userId: acceptedBid.profiles.user_id,
						type: "job_updated",
						title: "New Defect Published",
						message: `A defect "${defect.title}" has been published to your job.`,
						link: `/subcontractor/jobs/${selectedJobId}`,
						jobId: selectedJobId,
					});
				}
			} catch (notifErr) {
				logger.error("Error sending defect notification:", notifErr);
			}

			toast.success("Defect published to job");
			await onUpdated();
			onOpenChange(false);
		} catch (err) {
			logger.error("Error publishing defect:", err);
			toast.error("Failed to publish defect");
		} finally {
			setPublishing(false);
		}
	};

	const handleMarkResolved = async () => {
		setResolving(true);
		try {
			const resolvedAt = new Date().toISOString();
			const { error } = await supabase
				.from("project_defects")
				.update({
					status: "resolved",
					resolved_at: resolvedAt,
					resolved_by: defect.created_by,
					builder_notes: builderNotes.trim() || defect.builder_notes,
				})
				.eq("id", defect.id);
			if (error) throw error;

			await createVersionSnapshot("Marked as resolved/fixed by builder", {
				status: "resolved",
				builder_notes: builderNotes.trim() || defect.builder_notes,
				published_at: defect.published_at || resolvedAt,
			});

			// Notify subcontractor if published to a job
			if (defect.job_id) {
				try {
					const { data: acceptedBid } = await supabase
						.from("bids")
						.select(
							"subcontractor_id, profiles!bids_subcontractor_id_fkey(user_id)",
						)
						.eq("job_id", defect.job_id)
						.eq("status", "accepted")
						.maybeSingle();

					if (acceptedBid?.profiles?.user_id) {
						await createNotification({
							userId: acceptedBid.profiles.user_id,
							type: "job_updated",
							title: "Defect Resolved",
							message: `The defect "${defect.title}" has been marked as resolved by the builder.`,
							link: `/subcontractor/jobs/${defect.job_id}`,
							jobId: defect.job_id,
						});
					}
				} catch (notifErr) {
					logger.error("Error sending defect resolved notification:", notifErr);
				}
			}

			toast.success("Defect marked as resolved");
			setStatus("resolved");
			await onUpdated();
			onOpenChange(false);
		} catch (err) {
			logger.error("Error resolving defect:", err);
			toast.error("Failed to mark defect as resolved");
		} finally {
			setResolving(false);
		}
	};

	const statusOptions = isBuilder
		? ["open", "in_progress", "resolved"]
		: ["in_progress", "fix_attempted"];

	const isPublished = !!defect.published_at;
	const publishedJobTitle = defect.job_id
		? jobs.find((j) => j.id === defect.job_id)?.title
		: null;

	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent className="overflow-y-auto sm:max-w-md">
				<SheetHeader>
					<SheetTitle className="flex items-center gap-2">
						<AlertTriangle className="h-5 w-5 text-destructive" />
						{defect.title}
					</SheetTitle>
				</SheetHeader>
				<div className="mt-4 space-y-4">
					{/* Prominent Mark Fixed CTA for builders */}
					{isBuilder && defect.status !== "resolved" && (
						<div className="flex items-center justify-between gap-3 rounded-lg border-2 border-green-500/30 bg-green-50 p-3 dark:bg-green-900/10">
							<div className="text-sm">
								<p className="font-medium text-green-800 dark:text-green-300">
									Ready to close this defect?
								</p>
							</div>
							<Button
								onClick={handleMarkResolved}
								disabled={resolving}
								className="shrink-0 bg-green-600 text-white hover:bg-green-700"
							>
								<CheckCircle2 className="mr-1.5 h-4 w-4" />
								{resolving ? "Resolving..." : "Mark Fixed"}
							</Button>
						</div>
					)}

					<div className="flex flex-wrap gap-2">
						<Badge className={priorityBadge[defect.priority]}>
							{defect.priority}
						</Badge>
						<Badge className={statusBadge[defect.status]}>
							{defect.status.replace("_", " ")}
						</Badge>
						{isPublished && (
							<Badge
								variant="outline"
								className="border-primary text-[10px] text-primary"
							>
								<Send className="mr-1 h-3 w-3" />
								Published
							</Badge>
						)}
					</div>

					{defect.description && (
						<div>
							<Label className="text-muted-foreground text-xs">
								Description
							</Label>
							<p className="mt-0.5 text-sm">{defect.description}</p>
						</div>
					)}

					<div className="flex items-center gap-4 text-muted-foreground text-sm">
						<span className="flex items-center gap-1">
							<Calendar className="h-3.5 w-3.5" />
							{format(new Date(defect.created_at), "MMM d, yyyy")}
						</span>
						<span className="flex items-center gap-1">
							<MapPin className="h-3.5 w-3.5" />
							Pin ({Math.round(defect.pin_x)}%, {Math.round(defect.pin_y)}%)
						</span>
					</div>

					{creatorName && (
						<div className="flex items-center gap-1.5 text-sm">
							<User className="h-3.5 w-3.5 text-muted-foreground" />
							<span className="text-muted-foreground">Logged by:</span>
							<span>{creatorName}</span>
						</div>
					)}

					{assigneeName && (
						<div className="flex items-center gap-1.5 text-sm">
							<User className="h-3.5 w-3.5 text-muted-foreground" />
							<span className="text-muted-foreground">Assigned to:</span>
							<span>{assigneeName}</span>
						</div>
					)}

					{/* Published job info */}
					{isPublished && publishedJobTitle && (
						<div className="flex items-center gap-1.5 text-sm">
							<Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
							<span className="text-muted-foreground">Published to:</span>
							<span className="font-medium">{publishedJobTitle}</span>
						</div>
					)}

					{defect.builder_notes && !isBuilder && (
						<div className="rounded-lg bg-muted/50 p-3">
							<Label className="text-muted-foreground text-xs">
								Notes from Builder
							</Label>
							<p className="mt-0.5 text-sm">{defect.builder_notes}</p>
						</div>
					)}

					{/* Plan image with defect pin location */}
					{defect.plan_image_url && (
						<div>
							<Label className="text-muted-foreground text-xs">
								Defect Location on Plan
							</Label>
							<div
								className="relative mt-1 cursor-pointer overflow-hidden rounded border transition-all hover:ring-2 hover:ring-primary"
								onClick={() => setPlanFullscreen(true)}
								title="Click to view full size"
							>
								<img
									src={defect.plan_image_url}
									alt="Plan"
									className="w-full object-contain"
								/>
								<div
									className="absolute -mt-3 -ml-3 flex h-6 w-6 items-center justify-center"
									style={{ left: `${defect.pin_x}%`, top: `${defect.pin_y}%` }}
								>
									<MapPin className="h-6 w-6 text-destructive drop-shadow-md" />
								</div>
								<div className="absolute right-2 bottom-2 rounded-md border bg-background/80 px-2 py-1 text-xs backdrop-blur-sm">
									Click to enlarge
								</div>
							</div>
						</div>
					)}

					{/* Fullscreen plan overlay - full document view */}
					{planFullscreen && defect.plan_image_url && (
						<div
							className="fixed inset-0 z-[100] flex flex-col bg-background"
							onClick={() => setPlanFullscreen(false)}
						>
							<div className="flex shrink-0 items-center justify-between border-border border-b bg-background p-3">
								<h3 className="truncate font-medium text-sm">
									{defect.title} — Plan View
								</h3>
								<Button
									variant="outline"
									size="sm"
									onClick={() => setPlanFullscreen(false)}
								>
									Close
								</Button>
							</div>
							<div
								className="flex-1 overflow-auto p-4"
								onClick={(e) => e.stopPropagation()}
							>
								<div className="relative inline-block min-w-full">
									<img
										src={defect.plan_image_url}
										alt="Full Plan Document"
										className="h-auto w-full"
									/>
									<div
										className="absolute -mt-5 -ml-5 flex h-10 w-10 items-center justify-center"
										style={{
											left: `${defect.pin_x}%`,
											top: `${defect.pin_y}%`,
										}}
									>
										<MapPin className="h-10 w-10 text-destructive drop-shadow-lg" />
									</div>
								</div>
							</div>
						</div>
					)}

					{defect.photos && defect.photos.length > 0 && (
						<div>
							<Label className="text-muted-foreground text-xs">
								Evidence Photos
							</Label>
							<div className="mt-1 grid grid-cols-3 gap-2">
								{defect.photos.map((url, i) => (
									<a
										key={i}
										href={url}
										target="_blank"
										rel="noopener noreferrer"
									>
										<img
											src={url}
											alt=""
											className="h-20 w-full rounded border object-cover"
										/>
									</a>
								))}
							</div>
						</div>
					)}

					{defect.resolution_notes && isBuilder && (
						<div className="rounded-lg bg-green-50 p-3 dark:bg-green-900/10">
							<Label className="text-muted-foreground text-xs">
								Subcontractor Resolution Notes
							</Label>
							<p className="mt-0.5 text-sm">{defect.resolution_notes}</p>
						</div>
					)}

					<hr className="border-border" />

					<div>
						<Label>Update Status</Label>
						<Select value={status} onValueChange={setStatus}>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{statusOptions.map((s) => (
									<SelectItem key={s} value={s}>
										{s.replace("_", " ")}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					{isBuilder && (
						<div>
							<Label>Notes for Subcontractor</Label>
							<Textarea
								value={builderNotes}
								onChange={(e) => setBuilderNotes(e.target.value)}
								rows={2}
								placeholder="Add instructions..."
							/>
						</div>
					)}

					{!isBuilder && (
						<div className="space-y-3">
							<div>
								<Label>Resolution Notes</Label>
								<Textarea
									value={resolutionNotes}
									onChange={(e) => setResolutionNotes(e.target.value)}
									rows={2}
									placeholder="Describe what was done to fix this defect..."
								/>
							</div>

							{/* Evidence upload for fix attempts */}
							{status === "fix_attempted" && (
								<div className="space-y-2 rounded-lg border border-border p-3">
									<Label className="flex items-center gap-1.5 font-medium text-xs">
										<Paperclip className="h-3.5 w-3.5" />
										Upload Evidence (Photos / Documents)
									</Label>
									<p className="text-muted-foreground text-xs">
										Attach photos or documents to evidence the fix before
										submitting.
									</p>
									<div>
										<input
											type="file"
											multiple
											accept="image/*,.pdf,.doc,.docx"
											onChange={handleEvidenceFileSelect}
											className="hidden"
											id="fix-evidence-upload"
										/>
										<Button
											variant="outline"
											size="sm"
											onClick={() =>
												document.getElementById("fix-evidence-upload")?.click()
											}
											type="button"
										>
											<Upload className="mr-1.5 h-3.5 w-3.5" />
											Choose Files
										</Button>
									</div>
									{fixEvidenceFiles.length > 0 && (
										<div className="space-y-1.5">
											{fixEvidenceFiles.map((file, i) => (
												<div
													key={i}
													className="flex items-center gap-2 rounded bg-muted/50 px-2 py-1.5 text-xs"
												>
													<Paperclip className="h-3 w-3 shrink-0 text-muted-foreground" />
													<span className="flex-1 truncate">{file.name}</span>
													<span className="shrink-0 text-muted-foreground">
														{(file.size / 1024).toFixed(0)}KB
													</span>
													<button
														onClick={() => removeEvidenceFile(i)}
														className="shrink-0 text-muted-foreground hover:text-destructive"
													>
														<X className="h-3.5 w-3.5" />
													</button>
												</div>
											))}
										</div>
									)}
								</div>
							)}

							{status === "fix_attempted" && (
								<p className="text-muted-foreground text-xs">
									The builder will be notified and can mark this as resolved
									once verified.
								</p>
							)}
						</div>
					)}

					{/* Publish to Job section (builder only) - at bottom of form */}
					{isBuilder && jobs.length > 0 && (
						<div className="space-y-2 rounded-lg border border-border p-3">
							<Label className="flex items-center gap-1.5 font-medium text-xs">
								<Send className="h-3.5 w-3.5" />
								Publish to Job
							</Label>
							<Select
								value={selectedJobId || undefined}
								onValueChange={setSelectedJobId}
							>
								<SelectTrigger>
									<SelectValue placeholder="Select a job..." />
								</SelectTrigger>
								<SelectContent>
									{jobs
										.filter((j) => j.id)
										.map((j) => (
											<SelectItem key={j.id} value={j.id}>
												{j.title}
											</SelectItem>
										))}
								</SelectContent>
							</Select>
							<Button
								variant="outline"
								size="sm"
								className="w-full"
								onClick={handlePublish}
								disabled={publishing || !selectedJobId}
							>
								<Send className="mr-1.5 h-3.5 w-3.5" />
								{publishing
									? "Publishing..."
									: isPublished
										? "Update & Republish"
										: "Publish to Subcontractor"}
							</Button>
						</div>
					)}

					<div className="flex gap-2">
						<Button
							onClick={handleSave}
							disabled={saving || uploading}
							variant={
								!isBuilder && status === "fix_attempted" ? "default" : "outline"
							}
							className="flex-1"
						>
							{uploading
								? "Uploading evidence..."
								: saving
									? "Saving..."
									: !isBuilder && status === "fix_attempted"
										? "Submit Fix Attempt"
										: "Save Changes"}
						</Button>
					</div>

					<hr className="border-border" />

					{/* Version History / Audit Trail */}
					<DefectVersionHistory
						defectId={defect.id}
						publishedOnly={!isBuilder}
					/>
				</div>
			</SheetContent>
		</Sheet>
	);
}

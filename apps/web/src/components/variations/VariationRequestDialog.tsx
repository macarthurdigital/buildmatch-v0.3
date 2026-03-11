"use client";

import {
	FileText,
	Image as ImageIcon,
	Loader2,
	Plus,
	Upload,
	X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getFileTypeDescription, validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";

import type { MilestoneOption, VariationType } from "./types";

export type { MilestoneOption, VariationType } from "./types";

interface VariationRequestDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	jobId: string;
	jobTitle: string;
	requesterId: string;
	otherPartyId: string;
	/** Role of the OTHER party (recipient of the notification) */
	otherPartyRole: "builder" | "subcontractor";
	currentTotal?: number;
	milestones?: MilestoneOption[];
	onSuccess?: () => void;
}

const VARIATION_TYPE_LABELS: Record<VariationType, string> = {
	scope_increase: "Scope Increase",
	scope_decrease: "Scope Decrease",
	timeline_extension: "Timeline Extension",
	timeline_reduction: "Timeline Reduction",
	material_change: "Material/Specification Change",
	other: "Other",
};

export default function VariationRequestDialog({
	open,
	onOpenChange,
	jobId,
	jobTitle,
	requesterId,
	otherPartyId,
	otherPartyRole,
	currentTotal = 0,
	milestones = [],
	onSuccess,
}: VariationRequestDialogProps) {
	const { profile } = useAuth();
	const [loading, setLoading] = useState(false);
	const [variationType, setVariationType] =
		useState<VariationType>("scope_increase");
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [amountChange, setAmountChange] = useState("");
	const [daysChange, setDaysChange] = useState("");

	// New milestone creation state
	const [createNewMilestone, setCreateNewMilestone] = useState(false);
	const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
	const [newMilestoneDescription, setNewMilestoneDescription] = useState("");

	// File attachment state
	const [attachments, setAttachments] = useState<File[]>([]);
	const [previews, setPreviews] = useState<
		{ url: string; type: "image" | "file" }[]
	>([]);
	const [uploading, setUploading] = useState(false);

	// Auto-select first unpaid milestone if available
	const firstUnpaidMilestone =
		milestones.find((m) => m.order_index >= 0) || null;
	const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>(
		firstUnpaidMilestone?.id || "",
	);

	// Sync auto-selection when milestones change (e.g. dialog opens)
	useEffect(() => {
		if (open && milestones.length > 0 && !selectedMilestoneId) {
			// Select first unpaid milestone
			const unpaid = milestones.find((m) => true); // all passed milestones are valid choices
			if (unpaid) setSelectedMilestoneId(unpaid.id);
		}
	}, [open, milestones, selectedMilestoneId]);

	const resetForm = () => {
		setVariationType("scope_increase");
		setTitle("");
		setDescription("");
		setAmountChange("");
		setDaysChange("");
		setSelectedMilestoneId("");
		setCreateNewMilestone(false);
		setNewMilestoneTitle("");
		setNewMilestoneDescription("");
		setAttachments([]);
		setPreviews([]);
	};

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || []);
		const validFiles = files.filter((file) => {
			const result = validateFile(file, "documents");
			if (!result.valid) {
				toast({
					title: "Invalid file",
					description: result.error,
					variant: "destructive",
				});
				return false;
			}
			return true;
		});

		if (attachments.length + validFiles.length > 5) {
			toast({
				title: "Too many files",
				description: "Maximum 5 attachments allowed",
				variant: "destructive",
			});
			return;
		}

		setAttachments((prev) => [...prev, ...validFiles]);

		// Create previews
		validFiles.forEach((file) => {
			if (file.type.startsWith("image/")) {
				const reader = new FileReader();
				reader.onload = (e) => {
					setPreviews((prev) => [
						...prev,
						{ url: e.target?.result as string, type: "image" },
					]);
				};
				reader.readAsDataURL(file);
			} else {
				setPreviews((prev) => [...prev, { url: file.name, type: "file" }]);
			}
		});
	};

	const removeAttachment = (index: number) => {
		setAttachments((prev) => prev.filter((_, i) => i !== index));
		setPreviews((prev) => prev.filter((_, i) => i !== index));
	};

	const uploadAttachments = async (): Promise<string[]> => {
		if (!profile || attachments.length === 0) return [];

		const uploadedUrls: string[] = [];

		for (const file of attachments) {
			const fileExt = file.name.split(".").pop();
			const fileName = `${profile.user_id}/${jobId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

			const { error: uploadError } = await supabase.storage
				.from("job-attachments")
				.upload(fileName, file);

			if (uploadError) {
				logger.error("Upload error:", uploadError);
				throw new Error(`Failed to upload ${file.name}`);
			}

			const { data: urlData } = supabase.storage
				.from("job-attachments")
				.getPublicUrl(fileName);

			uploadedUrls.push(urlData.publicUrl);
		}

		return uploadedUrls;
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!title.trim()) {
			toast({
				title: "Error",
				description: "Please provide a title for this variation",
				variant: "destructive",
			});
			return;
		}

		if (!description.trim()) {
			toast({
				title: "Error",
				description: "Please describe the variation",
				variant: "destructive",
			});
			return;
		}

		setLoading(true);
		setUploading(attachments.length > 0);
		try {
			// Upload attachments first
			const attachmentUrls = await uploadAttachments();

			// Capture proposer IP address
			let proposerIp = "";
			try {
				const ipRes = await fetch("https://api.ipify.org?format=json");
				const ipData = await ipRes.json();
				proposerIp = ipData.ip || "";
			} catch {
				/* IP capture is best-effort */
			}

			// Calculate amount change (negative for decreases)
			let finalAmountChange = Number.parseFloat(amountChange) || 0;
			if (variationType === "scope_decrease") {
				finalAmountChange = -Math.abs(finalAmountChange);
			}

			// Calculate days change (negative for reductions)
			let finalDaysChange = Number.parseInt(daysChange) || 0;
			if (variationType === "timeline_reduction") {
				finalDaysChange = -Math.abs(finalDaysChange);
			}

			let milestoneIdToLink = selectedMilestoneId || null;

			// If creating a new milestone, create it first
			if (createNewMilestone && finalAmountChange > 0) {
				const nextOrderIndex =
					milestones.length > 0
						? Math.max(...milestones.map((m) => m.order_index)) + 1
						: 0;

				const { data: newMilestone, error: milestoneError } = await supabase
					.from("job_milestones")
					.insert({
						job_id: jobId,
						title: newMilestoneTitle.trim() || title.trim(),
						description: newMilestoneDescription.trim() || description.trim(),
						amount: finalAmountChange,
						order_index: nextOrderIndex,
						status: "pending",
					})
					.select("id")
					.single();

				if (milestoneError) throw milestoneError;
				milestoneIdToLink = newMilestone.id;

				// For new milestones, set amount_change to 0 since milestone already has the amount
				finalAmountChange = 0;
			}

			const { error } = await supabase.from("job_variations").insert({
				job_id: jobId,
				requested_by: requesterId,
				variation_type: variationType,
				title: title.trim(),
				description: description.trim(),
				amount_change: finalAmountChange,
				days_change: finalDaysChange,
				milestone_id: milestoneIdToLink,
				attachments: attachmentUrls,
				proposer_ip_address: proposerIp || null,
			} as any);

			if (error) throw error;

			// Notify the other party with the correct role-based link
			const otherPartyUserId = await getUserIdFromProfileId(otherPartyId);
			if (otherPartyUserId) {
				const notificationLink =
					otherPartyRole === "builder"
						? `/builder/jobs/${jobId}`
						: `/subcontractor/jobs/${jobId}`;
				await createNotification({
					userId: otherPartyUserId,
					type: "variation_request",
					title: "Variation Request 📝",
					message: `A variation has been requested for "${jobTitle}": ${title}`,
					link: notificationLink,
					jobId,
				});
			}

			toast({
				title: "Variation Requested",
				description: "Your variation request has been submitted for approval.",
			});

			resetForm();
			onOpenChange(false);
			onSuccess?.();
		} catch (error: any) {
			logger.error("Error creating variation:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to submit variation",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
			setUploading(false);
		}
	};

	const showAmountField = [
		"scope_increase",
		"scope_decrease",
		"material_change",
		"other",
	].includes(variationType);
	const showDaysField = [
		"timeline_extension",
		"timeline_reduction",
		"other",
	].includes(variationType);
	const showMilestoneSelector = showAmountField;
	const canCreateNewMilestone =
		variationType === "scope_increase" ||
		variationType === "material_change" ||
		variationType === "other";

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[500px]">
				<DialogHeader>
					<DialogTitle>Request Variation</DialogTitle>
					<DialogDescription>
						Submit a change request for this job. The other party will need to
						approve before changes take effect.
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="space-y-2">
						<Label htmlFor="variationType">Variation Type</Label>
						<Select
							value={variationType}
							onValueChange={(v) => setVariationType(v as VariationType)}
						>
							<SelectTrigger>
								<SelectValue placeholder="Select type" />
							</SelectTrigger>
							<SelectContent>
								{Object.entries(VARIATION_TYPE_LABELS).map(([value, label]) => (
									<SelectItem key={value} value={value}>
										{label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<div className="space-y-2">
						<Label htmlFor="title">Title</Label>
						<Input
							id="title"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder="Brief title for this variation"
							required
						/>
					</div>

					<div className="space-y-2">
						<Label htmlFor="description">Description</Label>
						<Textarea
							id="description"
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							placeholder="Describe what's changing and why..."
							rows={4}
							required
						/>
					</div>

					{showMilestoneSelector && (
						<div className="space-y-4">
							{canCreateNewMilestone && (
								<div className="flex items-center justify-between rounded-lg bg-muted/50 p-3">
									<div className="space-y-0.5">
										<Label
											htmlFor="createNewMilestone"
											className="cursor-pointer font-medium text-sm"
										>
											Create new milestone
										</Label>
										<p className="text-muted-foreground text-xs">
											Add a new payment milestone for this variation
										</p>
									</div>
									<Switch
										id="createNewMilestone"
										checked={createNewMilestone}
										onCheckedChange={(checked) => {
											setCreateNewMilestone(checked);
											if (checked) setSelectedMilestoneId("");
										}}
									/>
								</div>
							)}

							{createNewMilestone ? (
								<div className="space-y-3 rounded-lg border bg-background p-3">
									<div className="flex items-center gap-2 font-medium text-primary text-sm">
										<Plus className="h-4 w-4" />
										New Milestone Details
									</div>
									<div className="space-y-2">
										<Label htmlFor="newMilestoneTitle">Milestone Title</Label>
										<Input
											id="newMilestoneTitle"
											value={newMilestoneTitle}
											onChange={(e) => setNewMilestoneTitle(e.target.value)}
											placeholder="e.g., Additional scope work"
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="newMilestoneDescription">
											Milestone Description (optional)
										</Label>
										<Textarea
											id="newMilestoneDescription"
											value={newMilestoneDescription}
											onChange={(e) =>
												setNewMilestoneDescription(e.target.value)
											}
											placeholder="Describe the work included in this milestone..."
											rows={2}
										/>
									</div>
									<p className="text-muted-foreground text-xs">
										A new milestone will be created with the variation amount as
										its value.
									</p>
								</div>
							) : milestones.length > 0 ? (
								<div className="space-y-2">
									<Label htmlFor="milestone">Apply to Existing Milestone</Label>
									<Select
										value={selectedMilestoneId}
										onValueChange={setSelectedMilestoneId}
									>
										<SelectTrigger>
											<SelectValue placeholder="Select a milestone to update" />
										</SelectTrigger>
										<SelectContent>
											{milestones.map((milestone) => (
												<SelectItem key={milestone.id} value={milestone.id}>
													{milestone.order_index + 1}. {milestone.title} ($
													{milestone.amount.toLocaleString()})
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<p className="text-muted-foreground text-xs">
										The variation amount will be added to this milestone when
										approved.
									</p>
								</div>
							) : (
								<p className="text-muted-foreground text-sm">
									No existing milestones. Toggle "Create new milestone" above to
									add one.
								</p>
							)}
						</div>
					)}

					{/* File Attachments */}
					<div className="space-y-2">
						<Label>Supporting Documents (Optional)</Label>
						<p className="text-muted-foreground text-xs">
							Attach photos or documents to support your variation request.
						</p>

						<div className="flex items-center gap-2">
							<Input
								type="file"
								accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
								multiple
								onChange={handleFileChange}
								disabled={loading || attachments.length >= 5}
								className="flex-1"
								id="variation-attachment-upload"
							/>
							<Label
								htmlFor="variation-attachment-upload"
								className="cursor-pointer rounded-md border p-2 hover:bg-muted"
							>
								<Upload className="h-5 w-5" />
							</Label>
						</div>
						<p className="text-muted-foreground text-xs">
							Max 5 files. {getFileTypeDescription("documents")}
						</p>
					</div>

					{previews.length > 0 && (
						<div className="grid grid-cols-3 gap-2">
							{previews.map((preview, index) => (
								<div key={index} className="group relative">
									{preview.type === "image" ? (
										<img
											src={preview.url}
											alt={`Attachment ${index + 1}`}
											className="h-20 w-full rounded-lg border object-cover"
										/>
									) : (
										<div className="flex h-20 w-full flex-col items-center justify-center rounded-lg border bg-muted/50 p-2">
											<FileText className="h-6 w-6 text-muted-foreground" />
											<span className="mt-1 w-full truncate text-center text-muted-foreground text-xs">
												{preview.url}
											</span>
										</div>
									)}
									<button
										type="button"
										onClick={() => removeAttachment(index)}
										disabled={loading}
										className="absolute -top-2 -right-2 rounded-full bg-destructive p-1 text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
									>
										<X className="h-3 w-3" />
									</button>
								</div>
							))}
						</div>
					)}

					{showAmountField && (
						<div className="space-y-2">
							<Label htmlFor="amountChange">
								{variationType === "scope_decrease"
									? "Amount to Reduce ($)"
									: "Additional Amount ($)"}
							</Label>
							<Input
								id="amountChange"
								type="number"
								min="0"
								step="0.01"
								value={amountChange}
								onChange={(e) => setAmountChange(e.target.value)}
								placeholder="0.00"
							/>
							{currentTotal > 0 && amountChange && (
								<p className="text-muted-foreground text-sm">
									New total: $
									{(
										currentTotal +
										(variationType === "scope_decrease"
											? -Math.abs(Number.parseFloat(amountChange) || 0)
											: Number.parseFloat(amountChange) || 0)
									).toLocaleString()}
								</p>
							)}
							{selectedMilestoneId && amountChange && (
								<p className="text-muted-foreground text-sm">
									{(() => {
										const selectedMilestone = milestones.find(
											(m) => m.id === selectedMilestoneId,
										);
										if (!selectedMilestone) return null;
										const change =
											variationType === "scope_decrease"
												? -Math.abs(Number.parseFloat(amountChange) || 0)
												: Number.parseFloat(amountChange) || 0;
										return `Milestone will become: $${(selectedMilestone.amount + change).toLocaleString()}`;
									})()}
								</p>
							)}
						</div>
					)}

					{showDaysField && (
						<div className="space-y-2">
							<Label htmlFor="daysChange">
								{variationType === "timeline_reduction"
									? "Days to Reduce"
									: "Additional Days"}
							</Label>
							<Input
								id="daysChange"
								type="number"
								min="0"
								value={daysChange}
								onChange={(e) => setDaysChange(e.target.value)}
								placeholder="0"
							/>
						</div>
					)}

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={loading}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={loading}>
							{loading ? (
								<>
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									{uploading ? "Uploading..." : "Submitting..."}
								</>
							) : (
								"Submit Request"
							)}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

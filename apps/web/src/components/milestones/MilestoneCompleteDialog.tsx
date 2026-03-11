"use client";

import { FileText, Image as ImageIcon, Loader2, Upload, X } from "lucide-react";
import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getFileTypeDescription, validateFile } from "@/lib/fileValidation";
import type { JobMilestone } from "./MilestoneList";

interface MilestoneCompleteDialogProps {
	milestone: JobMilestone | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onComplete: (
		milestone: JobMilestone,
		photoUrls: string[],
		notes: string,
	) => Promise<void>;
}

export default function MilestoneCompleteDialog({
	milestone,
	open,
	onOpenChange,
	onComplete,
}: MilestoneCompleteDialogProps) {
	const { profile } = useAuth();
	const [photos, setPhotos] = useState<File[]>([]);
	const [previews, setPreviews] = useState<
		{ url: string; type: "image" | "file"; name: string }[]
	>([]);
	const [notes, setNotes] = useState("");
	const [uploading, setUploading] = useState(false);
	const [submitting, setSubmitting] = useState(false);

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || []);
		const validFiles = files.filter((file) => {
			// Use centralized file validation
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

		if (photos.length + validFiles.length > 10) {
			toast({
				title: "Too many files",
				description: "Maximum 10 files allowed per milestone",
				variant: "destructive",
			});
			return;
		}

		setPhotos((prev) => [...prev, ...validFiles]);

		// Create previews
		validFiles.forEach((file) => {
			if (file.type.startsWith("image/")) {
				const reader = new FileReader();
				reader.onload = (e) => {
					setPreviews((prev) => [
						...prev,
						{
							url: e.target?.result as string,
							type: "image" as const,
							name: file.name,
						},
					]);
				};
				reader.readAsDataURL(file);
			} else {
				setPreviews((prev) => [
					...prev,
					{ url: "", type: "file" as const, name: file.name },
				]);
			}
		});
	};

	const removePhoto = (index: number) => {
		setPhotos((prev) => prev.filter((_, i) => i !== index));
		setPreviews((prev) => prev.filter((_, i) => i !== index));
	};

	const uploadPhotos = async (): Promise<string[]> => {
		if (!profile || photos.length === 0) return [];

		const uploadedUrls: string[] = [];

		for (const photo of photos) {
			const fileExt = photo.name.split(".").pop();
			const fileName = `${profile.user_id}/${milestone?.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

			const { error: uploadError } = await supabase.storage
				.from("milestone-photos")
				.upload(fileName, photo);

			if (uploadError) {
				console.error("Upload error:", uploadError);
				throw new Error(`Failed to upload ${photo.name}`);
			}

			const { data: urlData } = supabase.storage
				.from("milestone-photos")
				.getPublicUrl(fileName);

			uploadedUrls.push(urlData.publicUrl);
		}

		return uploadedUrls;
	};

	const handleSubmit = async () => {
		if (!milestone) return;

		setSubmitting(true);
		setUploading(photos.length > 0);

		try {
			const photoUrls = await uploadPhotos();
			await onComplete(milestone, photoUrls, notes.trim());

			// Reset state
			setPhotos([]);
			setPreviews([]);
			setNotes("");
			onOpenChange(false);
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message || "Failed to submit milestone",
				variant: "destructive",
			});
		} finally {
			setSubmitting(false);
			setUploading(false);
		}
	};

	const handleClose = () => {
		if (!submitting) {
			setPhotos([]);
			setPreviews([]);
			setNotes("");
			onOpenChange(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={handleClose}>
			<DialogContent className="max-w-lg">
				<DialogHeader>
					<DialogTitle>Mark Milestone Complete</DialogTitle>
					<DialogDescription>
						Submit "{milestone?.title}" for builder review. Upload progress
						photos to document your work.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4">
					<div className="rounded-lg bg-muted/50 p-4">
						<div className="flex items-center justify-between">
							<span className="font-medium">{milestone?.title}</span>
							<span className="font-bold text-lg text-primary">
								${milestone?.amount.toLocaleString()}
							</span>
						</div>
						{milestone?.description && (
							<p className="mt-1 text-muted-foreground text-sm">
								{milestone.description}
							</p>
						)}
					</div>

					<div className="space-y-2">
						<Label>Submission Notes (Optional)</Label>
						<Textarea
							placeholder="Add any notes about the completed work, materials used, or anything the builder should know..."
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							disabled={submitting}
							maxLength={1000}
							rows={3}
						/>
						<p className="text-right text-muted-foreground text-xs">
							{notes.length}/1000
						</p>
					</div>

					<div className="space-y-2">
						<Label>Progress Photos & Documents (Optional)</Label>
						<p className="text-muted-foreground text-sm">
							Upload photos or documents of the completed work to help the
							builder review your milestone.
						</p>

						<div className="flex items-center gap-2">
							<Input
								type="file"
								accept="image/jpeg,image/png,image/webp,image/gif,.pdf,.doc,.docx"
								multiple
								onChange={handleFileChange}
								disabled={submitting || photos.length >= 10}
								className="flex-1"
								id="photo-upload"
							/>
							<Label
								htmlFor="photo-upload"
								className="cursor-pointer rounded-md border p-2 hover:bg-muted"
							>
								<Upload className="h-5 w-5" />
							</Label>
						</div>
						<p className="text-muted-foreground text-xs">
							Max 10 files. {getFileTypeDescription("documents")}
						</p>
					</div>

					{previews.length > 0 && (
						<div className="grid grid-cols-3 gap-2">
							{previews.map((preview, index) => (
								<div key={index} className="group relative">
									{preview.type === "image" ? (
										<img
											src={preview.url}
											alt={`Progress photo ${index + 1}`}
											className="h-24 w-full rounded-lg border object-cover"
										/>
									) : (
										<div className="flex h-24 w-full flex-col items-center justify-center rounded-lg border bg-muted/50 p-2">
											<FileText className="h-6 w-6 text-muted-foreground" />
											<span className="mt-1 w-full truncate text-center text-muted-foreground text-xs">
												{preview.name}
											</span>
										</div>
									)}
									<button
										type="button"
										onClick={() => removePhoto(index)}
										disabled={submitting}
										className="absolute -top-2 -right-2 rounded-full bg-destructive p-1 text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
									>
										<X className="h-3 w-3" />
									</button>
								</div>
							))}
						</div>
					)}

					{photos.length === 0 && (
						<div className="rounded-lg border-2 border-dashed p-6 text-center text-muted-foreground">
							<ImageIcon className="mx-auto mb-2 h-8 w-8 opacity-50" />
							<p className="text-sm">No files selected</p>
							<p className="text-xs">
								Photos and documents help builders verify work quality
							</p>
						</div>
					)}
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={handleClose} disabled={submitting}>
						Cancel
					</Button>
					<Button onClick={handleSubmit} disabled={submitting}>
						{submitting ? (
							<>
								<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								{uploading ? "Uploading..." : "Submitting..."}
							</>
						) : (
							"Submit for Review"
						)}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

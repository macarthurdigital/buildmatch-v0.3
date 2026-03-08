"use client";

import { ImageIcon, Upload, X } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { optimizeProfileImage } from "@/lib/imageOptimization";
import { validateFile } from "@/lib/fileValidation";

const BUCKET = "builder-company-docs";

/** Sanitize file name for storage path: basename only, safe chars, reasonable length. */
function sanitizeFileName(name: string): string {
	const base = name.replace(/^.*[/\\]/, "").trim();
	const safe = base.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-");
	return (safe || "company-logo").slice(0, 200);
}

export interface ProfileLogoUploadProps {
	value: string;
	onChange: (url: string) => void;
	uploading: boolean;
	onUploadingChange: (v: boolean) => void;
	userId: string;
	/** When set, logo URL is persisted to profiles immediately on upload/remove so it shows after navigation. */
	profileId?: string;
	/** Called after logo is persisted to DB (upload or remove). Use e.g. refreshProfile. */
	onPersistSuccess?: () => void | Promise<unknown>;
	label?: string;
	description?: string;
	/** When true, only show preview (no upload or remove). */
	disabled?: boolean;
}

export default function ProfileLogoUpload({
	value,
	onChange,
	uploading,
	onUploadingChange,
	userId,
	profileId,
	onPersistSuccess,
	label = "Company Logo",
	description,
	disabled = false,
}: ProfileLogoUploadProps) {
	const fileInputRef = useRef<HTMLInputElement>(null);

	const persistLogoUrl = async (url: string | null) => {
		if (!profileId) return;
		const { error } = await supabase
			.from("profiles")
			.update({ company_logo_url: url } as Record<string, unknown>)
			.eq("id", profileId);
		if (error) throw error;
		await onPersistSuccess?.();
	}

	const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file || !userId) return;

		const validation = validateFile(file, "images");
		if (!validation.valid) {
			toast({
				title: "Error",
				description: validation.error ?? "Invalid file",
				variant: "destructive",
			});
			e.target.value = "";
			return;
		}

		onUploadingChange(true);
		try {
			const optimized = await optimizeProfileImage(file);
			const baseName = sanitizeFileName(optimized.name);
			const ext = optimized.name.split(".").pop()?.toLowerCase() ?? "jpg";
			const hasExt = /\.([a-zA-Z0-9]+)$/i.test(baseName);
			const fileName = hasExt ? baseName : `${baseName}.${ext}`;
			const filePath = `${userId}/${fileName}`;

			// upsert: true overwrites existing file at same path (same name = replace previous logo)
			const { error: uploadError } = await supabase.storage
				.from(BUCKET)
				.upload(filePath, optimized, { upsert: true });

			if (uploadError) throw uploadError;

			const { data: urlData } = supabase.storage
				.from(BUCKET)
				.getPublicUrl(filePath);

			onChange(urlData.publicUrl);
			if (profileId) {
				await persistLogoUrl(urlData.publicUrl);
				toast({ title: "Logo saved" });
			} else {
				toast({
					title: "Logo uploaded",
					description: "Remember to save your profile",
				});
			}
		} catch (err: unknown) {
			toast({
				title: "Error",
				description: err instanceof Error ? err.message : "Upload failed",
				variant: "destructive",
			});
		} finally {
			onUploadingChange(false);
			e.target.value = "";
		}
	};

	const handleRemove = async () => {
		onChange("");
		if (profileId) {
			try {
				await persistLogoUrl(null);
				toast({ title: "Logo removed" });
			} catch (err: unknown) {
				toast({
					title: "Error",
					description: err instanceof Error ? err.message : "Failed to remove logo",
					variant: "destructive",
				});
			}
		} else {
			toast({ title: "Logo removed" });
		}
	};

	return (
		<div className="space-y-2">
			{label && <Label>{label}</Label>}
			{description && (
				<p className="text-xs text-muted-foreground">{description}</p>
			)}
			<div className="flex items-center gap-4">
				{value ? (
					<div className="relative">
						<img
							src={value}
							alt="Company logo"
							className="h-16 w-16 rounded-lg border border-border bg-background object-contain"
						/>
						{!disabled && (
							<button
								type="button"
								onClick={handleRemove}
								className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
							>
								<X className="h-3 w-3" />
							</button>
						)}
					</div>
				) : (
					<div className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30">
						<ImageIcon className="h-6 w-6 text-muted-foreground/50" />
					</div>
				)}
				{!disabled && (
					<label className="cursor-pointer">
						<Button
							variant="outline"
							size="sm"
							disabled={uploading}
							className="gap-2"
							asChild
						>
							<span>
								<Upload className="h-4 w-4" />
								{uploading ? "Uploading..." : "Upload Logo"}
							</span>
						</Button>
						<input
							ref={fileInputRef}
							type="file"
							className="hidden"
							accept="image/png,image/jpeg,image/webp"
							onChange={handleFileChange}
						/>
					</label>
				)}
			</div>
		</div>
	);
}

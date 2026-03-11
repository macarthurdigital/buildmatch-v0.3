"use client";
import { FileText, Loader2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";

interface CompanyDocumentsUploaderProps {
	userId: string;
	documents: string[];
	onDocumentsChange: (documents: string[]) => void;
	maxDocuments?: number;
}

const BUCKET_NAME = "builder-company-docs";
const MAX_FILE_SIZE_MB = 10;

export default function CompanyDocumentsUploader({
	userId,
	documents,
	onDocumentsChange,
	maxDocuments = 10,
}: CompanyDocumentsUploaderProps) {
	const [uploading, setUploading] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (!files || files.length === 0) return;

		if (documents.length + files.length > maxDocuments) {
			toast({
				title: "Too many files",
				description: `Maximum ${maxDocuments} documents allowed`,
				variant: "destructive",
			});
			return;
		}

		setUploading(true);
		const newUrls: string[] = [];

		try {
			for (const file of Array.from(files)) {
				const validation = validateFile(file, "documents");
				if (!validation.valid) {
					toast({
						title: "Invalid file",
						description: validation.error,
						variant: "destructive",
					});
					continue;
				}

				const fileExt = file.name.split(".").pop();
				const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

				const { error: uploadError } = await supabase.storage
					.from(BUCKET_NAME)
					.upload(fileName, file);

				if (uploadError) throw uploadError;

				const { data: urlData } = supabase.storage
					.from(BUCKET_NAME)
					.getPublicUrl(fileName);

				newUrls.push(urlData.publicUrl);
			}

			if (newUrls.length > 0) {
				onDocumentsChange([...documents, ...newUrls]);
				toast({
					title: "Uploaded",
					description: `${newUrls.length} file(s) uploaded successfully`,
				});
			}
		} catch (error: any) {
			toast({
				title: "Upload failed",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setUploading(false);
			if (fileInputRef.current) {
				fileInputRef.current.value = "";
			}
		}
	};

	const handleRemove = async (urlToRemove: string) => {
		try {
			// Extract the file path from the URL
			const url = new URL(urlToRemove);
			const pathParts = url.pathname.split(`/${BUCKET_NAME}/`);
			if (pathParts.length > 1) {
				const filePath = pathParts[1];
				await supabase.storage.from(BUCKET_NAME).remove([filePath]);
			}

			onDocumentsChange(documents.filter((url) => url !== urlToRemove));
			toast({ title: "Removed", description: "Document removed" });
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		}
	};

	const isImage = (url: string) => {
		return /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => fileInputRef.current?.click()}
					disabled={uploading || documents.length >= maxDocuments}
					className="gap-2"
				>
					{uploading ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						<Upload className="h-4 w-4" />
					)}
					{uploading ? "Uploading..." : "Upload Documents"}
				</Button>
				<span className="text-muted-foreground text-xs">
					{documents.length}/{maxDocuments} • Max {MAX_FILE_SIZE_MB}MB per file
				</span>
			</div>

			<input
				ref={fileInputRef}
				type="file"
				accept="image/*,.pdf,.doc,.docx"
				multiple
				onChange={handleUpload}
				className="hidden"
			/>

			{documents.length > 0 && (
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
					{documents.map((url, index) => (
						<div
							key={index}
							className="group relative overflow-hidden rounded-lg border border-border bg-muted/30"
						>
							{isImage(url) ? (
								<img
									src={url}
									alt={`Company document ${index + 1}`}
									className="h-24 w-full object-cover"
								/>
							) : (
								<div className="flex h-24 w-full items-center justify-center">
									<FileText className="h-8 w-8 text-muted-foreground" />
								</div>
							)}
							<Button
								type="button"
								variant="destructive"
								size="icon"
								className="absolute top-1 right-1 h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100"
								onClick={() => handleRemove(url)}
							>
								<X className="h-3 w-3" />
							</Button>
							<div className="absolute right-0 bottom-0 left-0 bg-background/80 px-2 py-1">
								<span className="block truncate text-muted-foreground text-xs">
									{isImage(url) ? "Image" : "Document"}
								</span>
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

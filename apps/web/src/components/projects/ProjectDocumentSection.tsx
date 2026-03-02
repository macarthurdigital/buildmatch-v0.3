import {
	Calendar,
	ExternalLink,
	FileText,
	Image,
	Loader2,
	Upload,
	X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { getFileTypeDescription, validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";
import type { ProjectDocument } from "@/lib/projectTypes";

interface ProjectDocumentSectionProps {
	type: "plans" | "schedules" | "photos";
	documents: ProjectDocument[];
	onDocumentsChange: (documents: ProjectDocument[]) => void;
	projectId: string;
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
};

export default function ProjectDocumentSection({
	type,
	documents,
	onDocumentsChange,
	projectId,
}: ProjectDocumentSectionProps) {
	const { user } = useAuth();
	const [uploading, setUploading] = useState(false);
	const config = sectionConfig[type];
	const Icon = config.icon;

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
		};
	};

	const handleFileUpload = async (files: FileList | null) => {
		if (!files || files.length === 0) return;

		setUploading(true);

		try {
			const uploadPromises = Array.from(files).map((file) => uploadFile(file));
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
	};

	const removeDocument = (id: string) => {
		const updatedDocs = documents.filter((doc) => doc.id !== id);
		onDocumentsChange(updatedDocs);
	};

	return (
		<Card className="min-w-0">
			<CardHeader className="px-3 sm:px-6">
				<CardTitle className="flex items-center gap-2 text-base sm:text-lg">
					<Icon className="h-4 w-4 sm:h-5 sm:w-5" />
					{config.title}
				</CardTitle>
				<CardDescription>{documents.length} document(s)</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4 px-3 sm:px-6">
				{/* Upload button */}
				<div className="min-w-0 overflow-hidden rounded-lg border-2 border-dashed p-2 sm:p-4 text-center ">
					<p className="mb-2 sm:mb-3 text-muted-foreground text-[10px] sm:text-xs wrap-break-word">
						{getFileTypeDescription(config.category)}
					</p>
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
				</div>

				{/* Document list */}
				<div className="space-y-2">
					{documents.length === 0 ? (
						<p className="text-muted-foreground text-sm">No {type} uploaded</p>
					) : (
						documents.map((doc) => (
							<div
								key={doc.id}
								className="group flex min-w-0 items-center gap-2 sm:gap-3 rounded-lg border p-2 sm:p-3 transition-colors hover:bg-muted/50"
							>
								<Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
								<a
									href={doc.url}
									target="_blank"
									rel="noopener noreferrer"
									className="flex-1 truncate text-sm hover:underline"
								>
									{doc.name}
								</a>
								<div className="flex shrink-0 items-center gap-1">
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
										className="h-7 w-7 p-0 opacity-0 transition-opacity group-hover:opacity-100"
										onClick={() => removeDocument(doc.id)}
									>
										<X className="h-4 w-4 text-destructive" />
									</Button>
								</div>
							</div>
						))
					)}
				</div>
			</CardContent>
		</Card>
	);
}

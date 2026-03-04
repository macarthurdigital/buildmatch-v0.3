"use client";

import { FileText, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
	getFileTypeDescription,
	validateFile,
	type FileValidationCategory,
} from "@/lib/fileValidation";
import { toast } from "@/hooks/use-toast";

interface ReceiptUploadFieldProps {
	files: File[];
	onFilesChange: (files: File[]) => void;
	validationCategory?: FileValidationCategory;
	disabled?: boolean;
	label?: string;
}

const DEFAULT_CATEGORY: FileValidationCategory = "documents";

export function ReceiptUploadField({
	files,
	onFilesChange,
	validationCategory = DEFAULT_CATEGORY,
	disabled = false,
	label = "Receipts / attachments",
}: ReceiptUploadFieldProps) {
	const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
		const selected = e.target.files?.[0];
		if (!selected) return;
		const result = validateFile(selected, validationCategory);
		if (!result.valid) {
			toast({
				title: "Invalid file",
				description: result.error,
				variant: "destructive",
			});
			return;
		}
		onFilesChange([...files, selected].slice(0, 10));
		e.target.value = "";
	};

	const removeFile = (index: number) => {
		onFilesChange(files.filter((_, i) => i !== index));
	};

	return (
		<div className="space-y-2">
			<Label>{label}</Label>
			{files.length > 0 ? (
				<div className="space-y-2">
					{files.map((file, index) => (
						<div
							key={index}
							className="flex items-center gap-2 rounded-lg bg-secondary/50 p-3"
						>
							<FileText className="h-5 w-5 shrink-0 text-primary" />
							<span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => removeFile(index)}
								disabled={disabled}
								className="h-8 w-8 shrink-0 p-0"
							>
								<X className="h-4 w-4" />
							</Button>
						</div>
					))}
					{files.length < 10 && (
						<div className="rounded-lg border-2 border-dashed p-4 text-center">
							<input
								type="file"
								id="receipt-upload"
								accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx,.txt,.csv"
								className="hidden"
								onChange={handleFileSelect}
								disabled={disabled}
							/>
							<label htmlFor="receipt-upload" className="cursor-pointer">
								<Upload className="mx-auto mb-1 h-6 w-6 text-muted-foreground" />
								<p className="text-muted-foreground text-sm">Add another receipt</p>
								<p className="mt-1 text-muted-foreground text-xs">
									{getFileTypeDescription(validationCategory)}
								</p>
							</label>
						</div>
					)}
				</div>
			) : (
				<div className="rounded-lg border-2 border-dashed p-4 text-center">
					<input
						type="file"
						id="receipt-upload-initial"
						accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx,.txt,.csv"
						className="hidden"
						onChange={handleFileSelect}
						disabled={disabled}
					/>
					<label htmlFor="receipt-upload-initial" className="cursor-pointer">
						<Upload className="mx-auto mb-1 h-6 w-6 text-muted-foreground" />
						<p className="text-muted-foreground text-sm">Upload receipts (optional)</p>
						<p className="mt-1 text-muted-foreground text-xs">
							{getFileTypeDescription(validationCategory)}
						</p>
					</label>
				</div>
			)}
		</div>
	);
}

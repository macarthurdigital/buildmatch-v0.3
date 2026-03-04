"use client";

import { ExternalLink } from "lucide-react";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface ContractPreviewDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Either document_url or a blob URL created from pdf_base64. Parent must revoke blob URLs on close. */
	pdfUrl: string | null;
	title?: string;
}

export function ContractPreviewDialog({
	open,
	onOpenChange,
	pdfUrl,
	title = "Draft contract preview",
}: ContractPreviewDialogProps) {
	const handleOpenInNewTab = () => {
		if (pdfUrl) window.open(pdfUrl, "_blank");
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className="w-[calc(100%-2rem)] max-w-[95vw] sm:max-w-[95vw] max-h-[90vh] flex flex-col gap-4 p-0"
				showCloseButton={true}
			>
				<DialogHeader className="px-6 pt-6 pb-0">
					<DialogTitle>{title}</DialogTitle>
				</DialogHeader>
				<div className="flex-1 min-h-0 overflow-hidden rounded-b-lg px-6">
					{pdfUrl ? (
						<iframe
							title={title}
							src={pdfUrl}
							className="w-full h-[70vh] min-h-[400px] border rounded-md bg-muted/30"
						/>
					) : (
						<div className="flex items-center justify-center h-[70vh] min-h-[400px] text-muted-foreground text-sm">
							No document to display
						</div>
					)}
				</div>
				<DialogFooter className="px-6 pb-6 pt-2 flex-row gap-2">
					<Button
						type="button"
						variant="outline"
						onClick={handleOpenInNewTab}
						disabled={!pdfUrl}
						className="gap-2"
					>
						<ExternalLink className="h-4 w-4" />
						Open in new tab
					</Button>
					<Button type="button" onClick={() => onOpenChange(false)}>
						Close
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

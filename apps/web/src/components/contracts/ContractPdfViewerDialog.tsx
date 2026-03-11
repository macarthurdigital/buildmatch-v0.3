"use client";

import { Download, Loader2, X } from "lucide-react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

const PdfPlanViewer = dynamic(
	() => import("@/components/defects/PdfPlanViewer").then((m) => m.default),
	{
		ssr: false,
		loading: () => (
			<div className="flex min-h-[240px] items-center justify-center">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		),
	},
);

interface ContractPdfViewerDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	pdfUrl: string | null;
	title?: string;
	loading?: boolean;
	/** Optional filename when downloading (e.g. "Contract Summary - Job.pdf" for executed contracts). */
	downloadFilename?: string;
}

export default function ContractPdfViewerDialog({
	open,
	onOpenChange,
	pdfUrl,
	title = "Draft Contract Preview",
	loading = false,
	downloadFilename = "contract-preview.pdf",
}: ContractPdfViewerDialogProps) {
	const handleDownload = () => {
		if (!pdfUrl) return;
		const link = document.createElement("a");
		link.href = pdfUrl;
		link.download = downloadFilename;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="flex h-[90vh] w-[95vw] max-w-4xl flex-col gap-0 p-0">
				<DialogHeader className="flex-row items-center justify-between space-y-0 border-b px-4 py-3">
					<div>
						<DialogTitle className="text-base">{title}</DialogTitle>
						<DialogDescription className="sr-only">
							Preview and download the generated contract PDF.
						</DialogDescription>
					</div>
					<div className="flex items-center gap-2">
						{pdfUrl && (
							<Button variant="outline" size="sm" onClick={handleDownload}>
								<Download className="mr-1.5 h-4 w-4" />
								Download
							</Button>
						)}
						<Button
							variant="ghost"
							size="icon"
							className="h-8 w-8"
							onClick={() => onOpenChange(false)}
						>
							<X className="h-4 w-4" />
						</Button>
					</div>
				</DialogHeader>
				<div className="min-h-0 flex-1 overflow-auto bg-muted/20 p-4">
					{loading ? (
						<div className="flex h-full min-h-[240px] items-center justify-center">
							<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
							<span className="ml-3 text-muted-foreground">
								Generating contract preview…
							</span>
						</div>
					) : pdfUrl ? (
						<PdfPlanViewer pdfUrl={pdfUrl} pins={[]} />
					) : (
						<div className="flex h-full items-center justify-center text-muted-foreground">
							No document to display
						</div>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}

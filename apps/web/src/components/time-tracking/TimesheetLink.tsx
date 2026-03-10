import { FileText, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface TimesheetLinkProps {
	timesheetUrl: string;
	label?: string;
}

export function TimesheetLink({ timesheetUrl, label = "View Timesheet" }: TimesheetLinkProps) {
	const [loading, setLoading] = useState(false);

	const handleClick = async (e: React.MouseEvent) => {
		e.preventDefault();
		setLoading(true);

		try {
			// The timesheet_url might be stored as just the path or as a full URL
			let bucket = "swms-documents";
			let path = timesheetUrl;

			// Check if it's a full Supabase storage URL (public or signed)
			const urlParts = timesheetUrl.match(
				/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+?)(?:\?.*)?$/,
			);
			if (urlParts) {
				bucket = urlParts[1];
				path = decodeURIComponent(urlParts[2]);
			} else if (timesheetUrl.startsWith("http")) {
				// If it's an external URL, open directly via link to avoid popup blockers
				const link = document.createElement("a");
				link.href = timesheetUrl;
				link.target = "_blank";
				link.rel = "noopener noreferrer";
				document.body.appendChild(link);
				link.click();
				document.body.removeChild(link);
				return;
			}

			const { data, error } = await supabase.storage
				.from(bucket)
				.createSignedUrl(path, 3600);

			if (error) throw error;

			if (data?.signedUrl) {
				// Use link element to avoid popup blockers
				const link = document.createElement("a");
				link.href = data.signedUrl;
				link.target = "_blank";
				link.rel = "noopener noreferrer";
				document.body.appendChild(link);
				link.click();
				document.body.removeChild(link);
			}
		} catch (error) {
			console.error("Error generating signed URL:", error);
			toast.error("Unable to open timesheet. Please try again.");
		} finally {
			setLoading(false);
		}
	};

	return (
		<button
			type="button"
			onClick={handleClick}
			disabled={loading}
			className="mt-1 flex items-center gap-1 text-primary text-sm hover:underline disabled:opacity-50"
		>
			{loading ? (
				<Loader2 className="h-3 w-3 animate-spin" />
			) : (
				<FileText className="h-3 w-3" />
			)}
			{label}
		</button>
	);
}

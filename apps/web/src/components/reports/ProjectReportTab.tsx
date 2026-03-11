"use client";

import { format } from "date-fns";
import { Eye, FileText, Loader2, Plus, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useProjectReports } from "@/hooks/useProjectReports";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import GenerateReportDialog from "./GenerateReportDialog";

interface ProjectReportTabProps {
	projectId: string;
	projectName: string;
}

export default function ProjectReportTab({
	projectId,
	projectName,
}: ProjectReportTabProps) {
	const { profile } = useAuth();
	const { data: reports, isLoading: loading, refetch } = useProjectReports(projectId);
	const [generateOpen, setGenerateOpen] = useState(false);

	const handleCopyShareLink = (token: string) => {
		const url = `${window.location.origin}/report/${token}`;
		navigator.clipboard.writeText(url);
		toast.success("Report link copied to clipboard");
	};

	const handlePublish = async (reportId: string) => {
		try {
			const { error } = await supabase
				.from("project_reports")
				.update({ status: "published" })
				.eq("id", reportId);
			if (error) throw error;
			toast.success("Report published");
			refetch();
		} catch (err) {
			logger.error("Error publishing report:", err);
			toast.error("Failed to publish report");
		}
	};

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
			</div>
		);
	}

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<p className="text-muted-foreground text-sm">
					Generate professional status reports to share with your clients.
				</p>
				<Button onClick={() => setGenerateOpen(true)}>
					<Plus className="mr-2 h-4 w-4" />
					Generate Report
				</Button>
			</div>

			{reports.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<p className="mb-2 text-muted-foreground">No reports yet</p>
						<p className="text-muted-foreground text-sm">
							Generate your first project status report to share with your
							client.
						</p>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-3">
					{reports.map((report) => {
						const data = report.report_data as Record<string, unknown> | null;
						return (
							<Card
								key={report.id}
								className="transition-shadow hover:shadow-md"
							>
								<CardContent className="p-4">
									<div className="flex items-center justify-between gap-4">
										<div className="min-w-0">
											<div className="mb-1 flex items-center gap-2">
												<FileText className="h-4 w-4 shrink-0 text-primary" />
												<h3 className="font-semibold text-sm">
													{format(new Date(report.report_month), "MMMM yyyy")}{" "}
													Report
												</h3>
												<Badge
													variant="outline"
													className={
														report.status === "published"
															? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
															: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
													}
												>
													{report.status}
												</Badge>
												<Badge variant="outline" className="text-xs">
													{report.generated_type}
												</Badge>
											</div>
											<div className="flex gap-3 text-muted-foreground text-xs">
												{data?.totalBudget != null && (
													<span>
														Budget: ${Number(data.totalBudget).toLocaleString()}
													</span>
												)}
												{data?.totalSpent != null && (
													<span>
														Spent: ${Number(data.totalSpent).toLocaleString()}
													</span>
												)}
												{data?.photoCount != null && (
													<span>{data.photoCount} photos</span>
												)}
											</div>
										</div>
										<div className="flex shrink-0 items-center gap-2">
											{report.status === "draft" && (
												<Button
													size="sm"
													variant="outline"
													onClick={() => handlePublish(report.id)}
												>
													Publish
												</Button>
											)}
											{report.status === "published" && report.share_token && (
												<Button
													size="sm"
													variant="outline"
													onClick={() =>
														handleCopyShareLink(report.share_token!)
													}
												>
													<Share2 className="mr-1 h-3.5 w-3.5" />
													Share
												</Button>
											)}
											{report.share_token && (
												<Button
													size="sm"
													variant="ghost"
													onClick={() =>
														window.open(
															`/report/${report.share_token}`,
															"_blank",
														)
													}
												>
													<Eye className="h-3.5 w-3.5" />
												</Button>
											)}
										</div>
									</div>
								</CardContent>
							</Card>
						);
					})}
				</div>
			)}

			{profile && (
				<GenerateReportDialog
					open={generateOpen}
					onOpenChange={setGenerateOpen}
					projectId={projectId}
					projectName={projectName}
					createdBy={profile.id}
					onGenerated={refetch}
				/>
			)}
		</div>
	);
}

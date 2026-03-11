"use client";

import { format } from "date-fns";
import {
	AlertTriangle,
	Building2,
	Camera,
	CheckCircle,
	Clock,
	DollarSign,
	FileText,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";

export default function SharedReport() {
	const params = useParams();
	const token = typeof params?.id === "string" ? params.id : undefined;
	const [report, setReport] = useState<any>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	useEffect(() => {
		if (!token) return;
		(async () => {
			const { data, error: err } = await (supabase as any)
				.from("project_reports")
				.select("*")
				.eq("share_token", token)
				.eq("status", "published")
				.single();
			if (err || !data) {
				setError("Report not found or not yet published.");
			} else {
				setReport(data);
			}
			setLoading(false);
		})();
	}, [token]);

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="animate-pulse text-muted-foreground">
					Loading report...
				</div>
			</div>
		);
	}

	if (error || !report) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<Card className="w-full max-w-md">
					<CardContent className="py-12 text-center">
						<AlertTriangle className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<p className="text-muted-foreground">{error}</p>
					</CardContent>
				</Card>
			</div>
		);
	}

	const data = report.report_data as any;

	return (
		<div className="min-h-screen bg-linear-to-b from-slate-50 to-white pt-20 dark:from-slate-950 dark:to-slate-900">
			{/* Header */}
			<div className="bg-linear-to-r from-slate-900 to-slate-800 text-white">
				<div className="mx-auto max-w-4xl px-6 py-10">
					<div className="mb-2 flex items-center gap-3 opacity-70">
						<Building2 className="h-5 w-5" />
						<span className="text-sm uppercase tracking-wider">
							Project Status Report
						</span>
					</div>
					<h1 className="mb-1 font-bold text-3xl">{data.projectName}</h1>
					<p className="text-lg opacity-80">{data.reportMonth}</p>
					<p className="mt-4 text-xs opacity-50">
						Generated {format(new Date(report.created_at), "MMMM d, yyyy")} ·
						Powered by BuildMatch
					</p>
				</div>
			</div>

			<div className="mx-auto max-w-4xl space-y-8 px-6 py-8">
				{/* Budget Overview */}
				<section>
					<h2 className="mb-4 flex items-center gap-2 font-semibold text-xl">
						<DollarSign className="h-5 w-5 text-primary" />
						Budget Overview
					</h2>
					<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
						<Card>
							<CardContent className="pt-4 pb-3">
								<p className="text-muted-foreground text-sm">Total Budget</p>
								<p className="font-bold text-2xl">
									${Number(data.totalBudget || 0).toLocaleString()}
								</p>
							</CardContent>
						</Card>
						<Card>
							<CardContent className="pt-4 pb-3">
								<p className="text-muted-foreground text-sm">Contracted</p>
								<p className="font-bold text-2xl">
									${Number(data.totalSpent || 0).toLocaleString()}
								</p>
							</CardContent>
						</Card>
						<Card>
							<CardContent className="pt-4 pb-3">
								<p className="text-muted-foreground text-sm">Paid to Date</p>
								<p className="font-bold text-2xl">
									${Number(data.totalPaid || 0).toLocaleString()}
								</p>
							</CardContent>
						</Card>
						<Card>
							<CardContent className="pt-4 pb-3">
								<p className="text-muted-foreground text-sm">Remaining</p>
								<p className="font-bold text-2xl">
									${Number(data.budgetRemaining || 0).toLocaleString()}
								</p>
							</CardContent>
						</Card>
					</div>
					{data.budgetUtilisation != null && (
						<div className="mt-4">
							<div className="mb-1 flex justify-between text-sm">
								<span className="text-muted-foreground">
									Budget Utilisation
								</span>
								<span className="font-medium">{data.budgetUtilisation}%</span>
							</div>
							<Progress value={data.budgetUtilisation} className="h-2" />
						</div>
					)}
				</section>

				<Separator />

				{/* Job Summary */}
				{data.jobSummary?.length > 0 && (
					<section>
						<h2 className="mb-4 flex items-center gap-2 font-semibold text-xl">
							<FileText className="h-5 w-5 text-primary" />
							Job Summary
						</h2>
						<div className="space-y-2">
							{data.jobSummary.map((job: any, i: number) => (
								<Card key={i}>
									<CardContent className="flex items-center justify-between p-3">
										<div>
											<p className="font-medium text-sm">{job.title}</p>
											{job.budget && (
												<p className="text-muted-foreground text-xs">
													Budget: ${Number(job.budget).toLocaleString()}
													{job.accepted &&
														` · Contracted: $${Number(job.accepted).toLocaleString()}`}
												</p>
											)}
										</div>
										<Badge variant="outline" className="text-xs">
											{job.status?.replace("_", " ")}
										</Badge>
									</CardContent>
								</Card>
							))}
						</div>
					</section>
				)}

				{/* Milestones */}
				{(data.completedMilestones?.length > 0 ||
					data.upcomingMilestones?.length > 0) && (
					<>
						<Separator />
						<section>
							<h2 className="mb-4 flex items-center gap-2 font-semibold text-xl">
								<CheckCircle className="h-5 w-5 text-primary" />
								Milestones
							</h2>
							{data.completedMilestones?.length > 0 && (
								<div className="mb-4">
									<h3 className="mb-2 font-medium text-muted-foreground text-sm">
										Completed
									</h3>
									<div className="space-y-1">
										{data.completedMilestones.map((m: any, i: number) => (
											<div
												key={i}
												className="flex items-center justify-between rounded bg-green-50 px-3 py-1.5 text-sm dark:bg-green-900/10"
											>
												<span className="flex items-center gap-2">
													<CheckCircle className="h-3.5 w-3.5 text-green-600" />
													{m.title}
												</span>
												<span className="font-medium">
													${Number(m.amount).toLocaleString()}
												</span>
											</div>
										))}
									</div>
								</div>
							)}
							{data.upcomingMilestones?.length > 0 && (
								<div>
									<h3 className="mb-2 font-medium text-muted-foreground text-sm">
										Upcoming
									</h3>
									<div className="space-y-1">
										{data.upcomingMilestones.map((m: any, i: number) => (
											<div
												key={i}
												className="flex items-center justify-between rounded bg-muted/50 px-3 py-1.5 text-sm"
											>
												<span className="flex items-center gap-2">
													<Clock className="h-3.5 w-3.5 text-muted-foreground" />
													{m.title}
												</span>
												<span className="font-medium">
													${Number(m.amount).toLocaleString()}
												</span>
											</div>
										))}
									</div>
								</div>
							)}
						</section>
					</>
				)}

				{/* Photos */}
				{data.photos?.length > 0 && (
					<>
						<Separator />
						<section>
							<h2 className="mb-4 flex items-center gap-2 font-semibold text-xl">
								<Camera className="h-5 w-5 text-primary" />
								Site Progress Photos
							</h2>
							<div className="grid grid-cols-2 gap-3 md:grid-cols-3">
								{data.photos.map((url: string, i: number) => (
									<a
										key={i}
										href={url}
										target="_blank"
										rel="noopener noreferrer"
									>
										<img
											src={url}
											alt={`Site photo ${i + 1}`}
											className="h-40 w-full rounded-lg border object-cover shadow-sm transition-shadow hover:shadow-md"
										/>
									</a>
								))}
							</div>
						</section>
					</>
				)}

				{/* Site Notes */}
				{data.diaryNotes?.length > 0 && (
					<>
						<Separator />
						<section>
							<h2 className="mb-4 font-semibold text-xl">Site Notes</h2>
							<div className="space-y-3">
								{data.diaryNotes.map((note: any, i: number) => (
									<div key={i} className="border-primary/30 border-l-2 pl-3">
										<p className="mb-0.5 text-muted-foreground text-xs">
											{format(new Date(note.date), "MMMM d, yyyy")}
										</p>
										<p className="text-sm">{note.notes}</p>
									</div>
								))}
							</div>
						</section>
					</>
				)}

				{/* Footer */}
				<div className="mt-8 border-t py-8 text-center text-muted-foreground text-xs">
					<p>
						This report was generated by BuildMatch ·
						build-match-australia.lovable.app
					</p>
				</div>
			</div>
		</div>
	);
}

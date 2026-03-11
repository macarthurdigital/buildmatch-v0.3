"use client";
import { ChevronDown, FolderOpen, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import JobDepository from "@/components/jobs/JobDepository";
import { Card, CardContent } from "@/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

interface AcceptedJob {
	id: string;
	title: string;
	trade_type: TradeType | string;
	builder_name: string;
	company_name: string | null;
}

export default function SubcontractorDocumentsPage() {
	const { profile } = useAuth();
	const [jobs, setJobs] = useState<AcceptedJob[]>([]);
	const [loading, setLoading] = useState(true);
	const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

	useEffect(() => {
		if (profile) fetchAcceptedJobs();
	}, [profile]);

	const fetchAcceptedJobs = async () => {
		if (!profile) return;
		try {
			const { data, error } = await supabase
				.from("bids")
				.select(
					"job_id, job:jobs!inner(id, title, trade_type, status, builder:profiles!jobs_builder_id_fkey(full_name, company_name))",
				)
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted")
				.in("job.status", ["in_progress", "completed"]);

			if (error) throw error;

			const mapped = (data || []).map(
				(b: {
					job: {
						id: string;
						title: string;
						trade_type: string;
						builder?: { full_name?: string; company_name?: string | null };
					};
				}) => ({
					id: b.job.id,
					title: b.job.title,
					trade_type: b.job.trade_type,
					builder_name: b.job.builder?.full_name || "Unknown",
					company_name: b.job.builder?.company_name || null,
				}),
			);
			setJobs(mapped);
		} catch (error) {
			logger.error("Error fetching accepted jobs:", error);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">
					Document Depository
				</h1>
				<p className="text-muted-foreground">
					Manage your documents for each job
				</p>
			</div>

			{loading ? (
				<div className="flex justify-center py-12">
					<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
				</div>
			) : jobs.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<FolderOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<p className="text-muted-foreground">
							No active jobs with documents yet.
						</p>
						<p className="mt-1 text-muted-foreground text-sm">
							Once you have accepted jobs, your document depositories will
							appear here.
						</p>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-3">
					{jobs.map((job) => (
						<Collapsible
							key={job.id}
							open={expandedJobId === job.id}
							onOpenChange={(open) => setExpandedJobId(open ? job.id : null)}
						>
							<CollapsibleTrigger asChild>
								<Card className="cursor-pointer transition-shadow hover:shadow-md">
									<CardContent className="p-4">
										<div className="flex items-center justify-between">
											<div>
												<h3 className="font-semibold">{job.title}</h3>
												<div className="mt-1 flex items-center gap-3 text-muted-foreground text-sm">
													<span>
														{TRADE_TYPE_LABELS[job.trade_type as TradeType] ||
															job.trade_type}
													</span>
													<span>•</span>
													<span>{job.company_name || job.builder_name}</span>
												</div>
											</div>
											<ChevronDown
												className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${expandedJobId === job.id ? "rotate-180" : ""}`}
											/>
										</div>
									</CardContent>
								</Card>
							</CollapsibleTrigger>
							<CollapsibleContent className="mt-2 ml-2">
								<JobDepository jobId={job.id} ownerType="subcontractor" />
							</CollapsibleContent>
						</Collapsible>
					))}
				</div>
			)}
		</div>
	);
}

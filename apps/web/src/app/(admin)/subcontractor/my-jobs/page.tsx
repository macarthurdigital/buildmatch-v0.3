"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
	ArrowRight,
	Briefcase,
	Calendar,
	CheckCircle2,
	Clock,
	DollarSign,
	History,
	MapPin,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import PortalLayout from "@/components/portal/PortalLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

interface JobWithBid {
	id: string;
	title: string;
	description: string;
	trade_type: TradeType;
	location: string;
	budget_min: number;
	budget_max: number;
	status: string;
	created_at: string;
	start_date: string | null;
	end_date: string | null;
	bid_amount: number;
	bid_id: string;
	builder_name: string | null;
	builder_company: string | null;
}

interface MilestoneInfo {
	job_id: string;
	total: number;
	completed: number;
	pending_approval: number;
}

export default function SubcontractorMyJobs() {
	const { profile } = useAuth();
	const [activeJobs, setActiveJobs] = useState<JobWithBid[]>([]);
	const [completedJobs, setCompletedJobs] = useState<JobWithBid[]>([]);
	const [milestones, setMilestones] = useState<Record<string, MilestoneInfo>>(
		{},
	);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (profile?.id) {
			fetchJobs();
		}
	}, [profile?.id]);

	const fetchJobs = async () => {
		if (!profile?.id) return;

		try {
			// Fetch accepted bids with job details
			const { data: bids, error } = await supabase
				.from("bids")
				.select(`
          id,
          amount,
          jobs (
            id,
            title,
            description,
            trade_type,
            location,
            budget_min,
            budget_max,
            status,
            created_at,
            start_date,
            end_date,
            builder_id
          )
        `)
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted");

			if (error) throw error;

			// Get builder info for each job
			const builderIds = [
				...new Set(
					bids?.map((b) => (b.jobs as any)?.builder_id).filter(Boolean),
				),
			];

			let builderMap: Record<
				string,
				{ full_name: string | null; company_name: string | null }
			> = {};
			if (builderIds.length > 0) {
				const { data: builders } = await supabase
					.from("profiles")
					.select("id, full_name, company_name")
					.in("id", builderIds);

				if (builders) {
					builderMap = builders.reduce(
						(acc, b) => {
							acc[b.id] = {
								full_name: b.full_name,
								company_name: b.company_name,
							};
							return acc;
						},
						{} as Record<
							string,
							{ full_name: string | null; company_name: string | null }
						>,
					);
				}
			}

			// Transform and categorize jobs
			const jobs: JobWithBid[] = (bids || [])
				.filter((b) => b.jobs)
				.map((b) => {
					const job = b.jobs as any;
					const builder = builderMap[job.builder_id];
					return {
						id: job.id,
						title: job.title,
						description: job.description,
						trade_type: job.trade_type,
						location: job.location,
						budget_min: job.budget_min,
						budget_max: job.budget_max,
						status: job.status,
						created_at: job.created_at,
						start_date: job.start_date,
						end_date: job.end_date,
						bid_amount: b.amount,
						bid_id: b.id,
						builder_name: builder?.full_name || null,
						builder_company: builder?.company_name || null,
					};
				});

			const active = jobs.filter((j) => j.status === "in_progress");
			const completed = jobs.filter((j) => j.status === "completed");

			setActiveJobs(active);
			setCompletedJobs(completed);

			// Fetch milestone info for active jobs
			if (active.length > 0) {
				const jobIds = active.map((j) => j.id);
				const { data: milestonesData } = await supabase
					.from("job_milestones")
					.select("id, job_id, status")
					.in("job_id", jobIds);

				if (milestonesData) {
					const milestoneInfo: Record<string, MilestoneInfo> = {};
					jobIds.forEach((jobId) => {
						const jobMilestones = milestonesData.filter(
							(m) => m.job_id === jobId,
						);
						milestoneInfo[jobId] = {
							job_id: jobId,
							total: jobMilestones.length,
							completed: jobMilestones.filter((m) => m.status === "paid")
								.length,
							pending_approval: jobMilestones.filter(
								(m) => m.status === "pending_approval",
							).length,
						};
					});
					setMilestones(milestoneInfo);
				}
			}
		} catch (error) {
			console.error("Error fetching jobs:", error);
		} finally {
			setLoading(false);
		}
	};

	const getStatusBadge = (status: string) => {
		switch (status) {
			case "in_progress":
				return <Badge className="bg-blue-500">In Progress</Badge>;
			case "completed":
				return <Badge className="bg-green-500">Completed</Badge>;
			default:
				return <Badge variant="secondary">{status}</Badge>;
		}
	};

	const JobCard = ({
		job,
		showMilestones = false,
	}: {
		job: JobWithBid;
		showMilestones?: boolean;
	}) => {
		const milestoneInfo = milestones[job.id];

		return (
			<Card className="transition-shadow hover:shadow-md">
				<CardContent className="p-6">
					<div className="flex flex-col gap-4">
						<div className="flex items-start justify-between">
							<div className="flex-1">
								<div className="mb-2 flex items-center gap-2">
									<h3 className="font-semibold text-lg">{job.title}</h3>
									{getStatusBadge(job.status)}
								</div>
								<p className="mb-3 line-clamp-2 text-muted-foreground text-sm">
									{job.description}
								</p>
							</div>
						</div>

						<div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
							<div className="flex items-center gap-2 text-muted-foreground">
								<Briefcase className="h-4 w-4" />
								<span>
									{TRADE_TYPE_LABELS[job.trade_type] || job.trade_type}
								</span>
							</div>
							<div className="flex items-center gap-2 text-muted-foreground">
								<MapPin className="h-4 w-4" />
								<span>{job.location}</span>
							</div>
							<div className="flex items-center gap-2 text-muted-foreground">
								<DollarSign className="h-4 w-4" />
								<span className="font-medium text-foreground">
									${job.bid_amount.toLocaleString()}
								</span>
							</div>
							{job.builder_company && (
								<div className="flex items-center gap-2 text-muted-foreground">
									<span>Builder: {job.builder_company}</span>
								</div>
							)}
						</div>

						{showMilestones && milestoneInfo && milestoneInfo.total > 0 && (
							<div className="flex items-center gap-4 border-t pt-2">
								<div className="flex items-center gap-2 text-sm">
									<CheckCircle2 className="h-4 w-4 text-green-500" />
									<span>
										{milestoneInfo.completed}/{milestoneInfo.total} milestones
										completed
									</span>
								</div>
								{milestoneInfo.pending_approval > 0 && (
									<Badge
										variant="outline"
										className="border-amber-300 text-amber-600"
									>
										{milestoneInfo.pending_approval} pending approval
									</Badge>
								)}
							</div>
						)}

						{job.start_date && (
							<div className="flex items-center gap-2 text-muted-foreground text-sm">
								<Calendar className="h-4 w-4" />
								<span>
									Started: {format(new Date(job.start_date), "MMM d, yyyy")}
									{job.end_date &&
										` • Completed: ${format(new Date(job.end_date), "MMM d, yyyy")}`}
								</span>
							</div>
						)}

						<div className="flex justify-end pt-2">
							<Button asChild variant="outline" size="sm">
								<Link href={`/subcontractor/jobs/${job.id}`}>
									View Details
									<ArrowRight className="ml-2 h-4 w-4" />
								</Link>
							</Button>
						</div>
					</div>
				</CardContent>
			</Card>
		);
	};

	if (loading) {
		return (
			<PortalLayout type="subcontractor">
				<div className="space-y-6">
					<Skeleton className="h-8 w-48" />
					<div className="space-y-4">
						{[1, 2, 3].map((i) => (
							<Skeleton key={i} className="h-48 w-full" />
						))}
					</div>
				</div>
			</PortalLayout>
		);
	}

	return (
		<PortalLayout type="subcontractor">
			<div className="space-y-6">
				<div>
					<h1 className="font-bold text-2xl">My Jobs</h1>
					<p className="text-muted-foreground">
						Manage your active jobs and view your work history
					</p>
				</div>

				<Tabs defaultValue="active" className="space-y-6">
					<TabsList>
						<TabsTrigger value="active" className="gap-2">
							<Clock className="h-4 w-4" />
							Active Jobs
							{activeJobs.length > 0 && (
								<Badge variant="secondary" className="ml-1">
									{activeJobs.length}
								</Badge>
							)}
						</TabsTrigger>
						<TabsTrigger value="history" className="gap-2">
							<History className="h-4 w-4" />
							Job History
							{completedJobs.length > 0 && (
								<Badge variant="secondary" className="ml-1">
									{completedJobs.length}
								</Badge>
							)}
						</TabsTrigger>
					</TabsList>

					<TabsContent value="active" className="space-y-4">
						{activeJobs.length === 0 ? (
							<Card>
								<CardContent className="py-12 text-center">
									<Briefcase className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
									<h3 className="mb-2 font-medium text-lg">No Active Jobs</h3>
									<p className="mb-4 text-muted-foreground">
										You don't have any jobs in progress right now.
									</p>
									<Button asChild>
										<Link href="/subcontractor/jobs">
											Browse Available Jobs
										</Link>
									</Button>
								</CardContent>
							</Card>
						) : (
							activeJobs.map((job) => (
								<JobCard key={job.id} job={job} showMilestones />
							))
						)}
					</TabsContent>

					<TabsContent value="history" className="space-y-4">
						{completedJobs.length === 0 ? (
							<Card>
								<CardContent className="py-12 text-center">
									<History className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
									<h3 className="mb-2 font-medium text-lg">No Job History</h3>
									<p className="text-muted-foreground">
										Your completed jobs will appear here.
									</p>
								</CardContent>
							</Card>
						) : (
							completedJobs.map((job) => <JobCard key={job.id} job={job} />)
						)}
					</TabsContent>
				</Tabs>
			</div>
		</PortalLayout>
	);
}

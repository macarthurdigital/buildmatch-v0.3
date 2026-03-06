"use client";
import { formatDistanceToNow } from "date-fns";
import {
	ArrowRight,
	Briefcase,
	CheckCircle,
	Clock,
	DollarSign,
	FileText,
	Hammer,
	Info,
	Star,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { useNetEarnings } from "@/hooks/useNetEarnings";
import { useProfileRating } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	type Bid,
	type Job,
	type Review,
	TRADE_TYPE_LABELS,
} from "@/lib/types";
import { getBidTotalAmount } from "@/lib/bid-utils";

interface CompletedJobForReview {
	job: Job;
	builderName: string;
	builderId?: string;
	hasReviewed: boolean;
}

interface JobMilestone {
	id: string;
	job_id: string;
	title: string;
	amount: number;
	status: string;
}

interface AcceptedJobWithMilestones {
	bid: Bid & { job: Job };
	milestones: JobMilestone[];
}

export default function SubcontractorDashboard() {
	const { profile } = useAuth();
	const profileRating = useProfileRating(profile?.id);
	const netEarnings = useNetEarnings(profile?.id);
	const [availableJobs, setAvailableJobs] = useState<Job[]>([]);
	const [myBids, setMyBids] = useState<(Bid & { job: Job })[]>([]);
	const [activeJobs, setActiveJobs] = useState<AcceptedJobWithMilestones[]>([]);
	const [pendingReviews, setPendingReviews] = useState<CompletedJobForReview[]>(
		[],
	);
	const [stats, setStats] = useState({ activeBids: 0, wonJobs: 0 });
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (profile) fetchDashboardData();
	}, [profile]);

	const fetchDashboardData = async () => {
		if (!profile) return;
		try {
			const { data: jobsData } = await supabase
				.from("jobs")
				.select("*")
				.eq("status", "open")
				.order("created_at", { ascending: false })
				.limit(5);
			if (jobsData) setAvailableJobs(jobsData as unknown as Job[]);

			const { data: bidsData } = await supabase
				.from("bids")
				.select("*, job:jobs(*)")
				.eq("subcontractor_id", profile.id)
				.order("created_at", { ascending: false })
				.limit(5);
			if (bidsData) setMyBids(bidsData as unknown as (Bid & { job: Job })[]);

			// Fetch accepted bids (in progress jobs)
			const { data: acceptedBidsData } = await supabase
				.from("bids")
				.select("*, job:jobs(*)")
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted")
				.order("updated_at", { ascending: false })
				.limit(5);

			if (acceptedBidsData) {
				const activeJobsWithMilestones: AcceptedJobWithMilestones[] = [];

				for (const bid of acceptedBidsData as unknown as (Bid & { job: Job })[]) {
					if (
						bid.job?.status === "in_progress" ||
						bid.job?.status === "completed"
					) {
						const { data: milestonesData } = await supabase
							.from("job_milestones")
							.select("*")
							.eq("job_id", bid.job_id)
							.order("order_index", { ascending: true });

						activeJobsWithMilestones.push({
							bid,
							milestones: (milestonesData || []) as JobMilestone[],
						});
					}
				}

				setActiveJobs(activeJobsWithMilestones);
			}

			const { count: activeBidsCount } = await supabase
				.from("bids")
				.select("*", { count: "exact", head: true })
				.eq("subcontractor_id", profile.id)
				.eq("status", "pending");
			const { count: wonJobsCount } = await supabase
				.from("bids")
				.select("*", { count: "exact", head: true })
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted");

			// Fetch completed jobs needing reviews
			const { data: completedBidsData } = await supabase
				.from("bids")
				.select(
					"*, job:jobs(*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name))",
				)
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted");

			if (completedBidsData) {
				const completedJobs = completedBidsData.filter(
					(bid: any) => bid.job?.status === "completed",
				);

				// Check which jobs have been reviewed by subcontractor
				const jobIds = completedJobs.map((b: any) => b.job_id);
				const { data: existingReviews } = await supabase
					.from("reviews")
					.select("job_id")
					.eq("reviewer_id", profile.id)
					.in("job_id", jobIds);

				const reviewedJobIds = new Set(
					(existingReviews || []).map((r) => r.job_id),
				);

				const pendingReviewJobs: CompletedJobForReview[] = completedJobs
					.filter((bid: any) => !reviewedJobIds.has(bid.job_id))
					.map((bid: any) => ({
						job: bid.job as Job,
						builderName:
							bid.job?.builder?.company_name ||
							bid.job?.builder?.full_name ||
							"Builder",
						builderId: bid.job?.builder?.id ?? bid.job?.builder_id,
						hasReviewed: false,
					}));

				setPendingReviews(pendingReviewJobs);
			}

			setStats({
				activeBids: activeBidsCount || 0,
				wonJobs: wonJobsCount || 0,
			});
		} catch (error) {
			logger.error("Error fetching dashboard:", error);
		} finally {
			setLoading(false);
		}
	};

	const getMilestoneStatus = (milestones: JobMilestone[]) => {
		const paid = milestones.filter((m) => m.status === "paid").length;
		const awaitingApproval = milestones.filter(
			(m) => m.status === "work_complete" || m.status === "approved",
		).length;
		const pending = milestones.filter((m) => m.status === "pending").length;
		return { paid, awaitingApproval, pending, total: milestones.length };
	};

	return (
		<div className="space-y-6">
				<PageHeader
					title={`Welcome back, ${profile?.full_name?.split(" ")[0] || ""}`}
					description="Find jobs and manage your bids"
				/>

				<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
					<Card className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5">
						<CardContent className="px-3 py-4 sm:p-6">
							<div className="flex items-center gap-2 sm:gap-3">
								<div className="rounded-lg bg-sky-200/60 p-1.5 dark:bg-sky-500/20 sm:p-2">
									<Briefcase className="h-4 w-4 text-sky-600 dark:text-sky-400 sm:h-5 sm:w-5" />
								</div>
								<div className="min-w-0 flex-1">
									<p className="font-bold text-lg sm:text-2xl">{stats.activeBids}</p>
									<p className="text-muted-foreground text-xs sm:text-sm">Active Bids</p>
								</div>
							</div>
						</CardContent>
					</Card>

					<Card className="bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5">
						<CardContent className="px-3 py-4 sm:p-6">
							<div className="flex items-center gap-2 sm:gap-3">
								<div className="rounded-lg bg-amber-200/60 p-1.5 dark:bg-amber-500/20 sm:p-2">
									<FileText className="h-4 w-4 text-amber-600 dark:text-amber-400 sm:h-5 sm:w-5" />
								</div>
								<div className="min-w-0 flex-1">
									<p className="font-bold text-lg sm:text-2xl">{stats.wonJobs}</p>
									<p className="text-muted-foreground text-xs sm:text-sm">Jobs Won</p>
								</div>
							</div>
						</CardContent>
					</Card>

					<Card className="bg-gradient-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5">
						<CardContent className="px-3 py-4 sm:px-6 sm:pt-6">
							<div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
								<div className="w-fit rounded-lg bg-emerald-200/60 p-1.5 dark:bg-emerald-500/20 sm:p-2">
									<DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400 sm:h-5 sm:w-5" />
								</div>
								<div className="flex min-w-0 flex-1 items-center gap-1.5">
									<p className="font-bold text-base sm:text-2xl truncate">
										{netEarnings.loading
											? "..."
											: netEarnings.netEarnings >= 10000
												? `$${(netEarnings.netEarnings / 1000).toFixed(1)}k`
												: `$${netEarnings.netEarnings.toLocaleString()}`}
									</p>
									<TooltipProvider>
										<Tooltip>
											<TooltipTrigger>
												<Info className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
											</TooltipTrigger>
											<TooltipContent className="max-w-xs">
												<p>
													Net earnings after platform commission (5–10%, with a
													7.5% repeat tier)
												</p>
											</TooltipContent>
										</Tooltip>
									</TooltipProvider>
								</div>
							</div>
							<p className="mt-1 text-muted-foreground text-xs sm:mt-0 sm:ml-12 sm:text-sm">
								Net Earnings
							</p>
						</CardContent>
					</Card>

					<Card className="bg-gradient-to-br from-violet-100/80 to-violet-50/40 dark:from-violet-500/10 dark:to-violet-500/5">
						<CardContent className="px-3 py-4 sm:p-6">
							<div className="flex items-center gap-2 sm:gap-3">
								<div className="rounded-lg bg-violet-200/60 p-1.5 dark:bg-violet-500/20 sm:p-2">
									<Star className="h-4 w-4 text-violet-600 dark:text-violet-400 sm:h-5 sm:w-5" />
								</div>
								<div className="min-w-0 flex-1">
									<p className="font-bold text-lg sm:text-2xl">
										{profileRating.loading
											? "..."
											: profileRating.totalReviews > 0
												? profileRating.avgRating.toFixed(1)
												: "New"}
									</p>
									<p className="text-muted-foreground text-xs sm:text-sm truncate">
										{profileRating.totalReviews > 0
											? `${profileRating.totalReviews} review${profileRating.totalReviews > 1 ? "s" : ""}`
											: "Avg Rating"}
									</p>
								</div>
							</div>
						</CardContent>
					</Card>
				</div>

				{/* Active & Completed Jobs with Milestone Progress */}
				{activeJobs.length > 0 && (
					<Card className="border-primary/30">
						<CardHeader className="pb-3">
							<div className="flex items-center justify-between">
								<div className="flex items-center gap-2">
									<Hammer className="h-5 w-5 text-primary" />
									<CardTitle className="text-lg">My Jobs</CardTitle>
								</div>
								{pendingReviews.length > 0 && (
									<Badge
										variant="secondary"
										className="bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
									>
										<Star className="mr-1 h-3 w-3 fill-yellow-500 text-yellow-500" />
										{pendingReviews.length} review
										{pendingReviews.length > 1 ? "s" : ""} pending
									</Badge>
								)}
							</div>
						</CardHeader>
						<CardContent>
							<div className="space-y-4">
								{activeJobs.map(({ bid, milestones }) => {
									const status = getMilestoneStatus(milestones);
									const nextPendingMilestone = milestones.find(
										(m) => m.status === "pending",
									);
									const isComplete = bid.job?.status === "completed";
									const needsReview = pendingReviews.some(
										(pr) => pr.job.id === bid.job_id,
									);

									return (
										<div
											key={bid.id}
											className="rounded-lg border border-border bg-background p-4 transition-colors hover:border-primary/50"
										>
											<Link
												href={`/subcontractor/jobs/${bid.job_id}`}
												className="block"
											>
												<div className="mb-3 flex items-start justify-between">
													<div>
														<p className="font-medium">{bid.job?.title}</p>
														<p className="text-muted-foreground text-sm">
															{bid.job?.location}
														</p>
													</div>
													<p className="font-bold text-primary">
														${getBidTotalAmount(bid).toLocaleString()}
													</p>
												</div>

												{/* Milestone progress */}
												<div className="space-y-2">
													<div className="flex items-center justify-between text-sm">
														<span className="text-muted-foreground">
															Milestone Progress
														</span>
														<span className="font-medium">
															{status.paid}/{status.total} paid
														</span>
													</div>
													<div className="h-2 overflow-hidden rounded-full bg-secondary">
														<div
															className="h-full bg-green-500 transition-all"
															style={{
																width: `${(status.paid / status.total) * 100}%`,
															}}
														/>
													</div>

													{/* Status badges */}
													<div className="flex items-center gap-2 pt-1">
														{status.awaitingApproval > 0 && (
															<Badge variant="secondary" className="text-xs">
																<Clock className="mr-1 h-3 w-3" />
																{status.awaitingApproval} awaiting approval
															</Badge>
														)}
														{status.pending > 0 &&
															status.awaitingApproval === 0 &&
															nextPendingMilestone &&
															!isComplete && (
																<Badge variant="outline" className="text-xs">
																	Next: {nextPendingMilestone.title}
																</Badge>
															)}
														{isComplete && (
															<Badge className="bg-green-500 text-xs">
																<CheckCircle className="mr-1 h-3 w-3" />
																Complete
															</Badge>
														)}
													</div>
												</div>
											</Link>

											{/* Review Now button for completed jobs */}
											{isComplete && needsReview && (
												<div className="mt-3 border-border border-t pt-3">
													<Link href="/subcontractor/reviews">
														<Button
															size="sm"
															className="w-full bg-yellow-500 text-white hover:bg-yellow-600"
														>
															<Star className="mr-1.5 h-4 w-4 fill-white" />
															Review Now
														</Button>
													</Link>
												</div>
											)}
										</div>
									);
								})}
							</div>
						</CardContent>
					</Card>
				)}

				<div className="grid gap-6 lg:grid-cols-2">
					<Card>
						<CardHeader className="flex flex-row items-center justify-between">
							<CardTitle className="text-lg">Available Jobs</CardTitle>
							<Link
								href="/subcontractor/jobs"
								className="flex items-center gap-1 text-primary text-sm hover:underline"
							>
								View all <ArrowRight className="h-3 w-3" />
							</Link>
						</CardHeader>
						<CardContent>
							{loading ? (
								<div className="space-y-3">
									{[1, 2, 3].map((i) => (
										<Skeleton key={i} className="h-16" />
									))}
								</div>
							) : availableJobs.length === 0 ? (
								<div className="py-8 text-center">
									<FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
									<p className="text-muted-foreground">No jobs available</p>
								</div>
							) : (
								<div className="space-y-3">
									{availableJobs.map((job) => (
										<Link
											key={job.id}
											href={`/subcontractor/jobs/${job.id}`}
											className="block rounded-lg border border-border p-3 transition-colors hover:bg-secondary/50"
										>
											<p className="font-medium text-foreground">{job.title}</p>
											<p className="text-muted-foreground text-sm">
												{TRADE_TYPE_LABELS[job.trade_type]} • {job.location}
											</p>
										</Link>
									))}
								</div>
							)}
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="text-lg">My Recent Bids</CardTitle>
						</CardHeader>
						<CardContent>
							{loading ? (
								<div className="space-y-3">
									{[1, 2, 3].map((i) => (
										<Skeleton key={i} className="h-16" />
									))}
								</div>
							) : myBids.length === 0 ? (
								<div className="py-8 text-center">
									<Briefcase className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
									<p className="text-muted-foreground">No bids yet</p>
								</div>
							) : (
								<div className="space-y-3">
									{myBids.map((bid) => (
										<div
											key={bid.id}
											className="rounded-lg border border-border p-3"
										>
											<div className="flex justify-between">
												<p className="font-medium">
													${getBidTotalAmount(bid).toLocaleString()}
												</p>
												<span className="text-muted-foreground text-xs">
													{formatDistanceToNow(new Date(bid.created_at), {
														addSuffix: true,
													})}
												</span>
											</div>
											<p className="text-muted-foreground text-sm">
												{bid.job?.title}
											</p>
										</div>
									))}
								</div>
							)}
						</CardContent>
					</Card>
				</div>
			</div>
	);
}

"use client";
import { formatDistanceToNow } from "date-fns";
import {
	AlertTriangle,
	ArrowRight,
	Briefcase,
	Clock,
	FileText,
	Plus,
	Star,
} from "lucide-react";
import Link from "next/link";
import PageHeader from "@/components/portal/PageHeader";
import { TrialBanner } from "@/components/portal/TrialBanner";
import { OverduePaymentBanner } from "@/components/trust-safety/OverduePaymentBanner";
import { PendingApprovalsBanner } from "@/components/trust-safety/PendingApprovalsBanner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useBuilderDashboard } from "@/hooks/useBuilderDashboard";
import { useBuilderPendingApprovals } from "@/hooks/useBuilderPendingApprovals";
import { useBuilderPaymentStatus } from "@/hooks/useBuilderPaymentStatus";
import { useBuilderSubscription } from "@/hooks/useBuilderSubscription";
import { useProfileRating } from "@/hooks/useProfileRating";
import { getBidTotalAmount } from "@/lib/bid-utils";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import UpcomingCapacityPanel from "@/components/builder/UpcomingCapacityPanel";

export default function BuilderDashboard() {
	const { profile } = useAuth();
	const profileRating = useProfileRating(profile?.id);
	const { jobs, recentBids, pendingReviews, stats, loading } =
		useBuilderDashboard(profile?.id);
	const paymentStatus = useBuilderPaymentStatus(profile?.id);
	const pendingApprovals = useBuilderPendingApprovals(profile?.id);
	const { status: subscriptionStatus } = useBuilderSubscription();

	const isBlocked =
		paymentStatus.hasOverduePayments ||
		(subscriptionStatus?.has_pending_reviews ?? false);

	return (
		<div className="space-y-6">
				<TrialBanner status={subscriptionStatus} compact />

				{/* Overdue Payment Warning */}
				<OverduePaymentBanner
					overdueTimeLogsCount={paymentStatus.overdueTimeLogsCount}
					overdueMilestonesCount={paymentStatus.overdueMilestonesCount}
					overdueJobs={paymentStatus.overdueJobs}
				/>

				{/* Pending timesheets/milestones awaiting builder approval */}
				<PendingApprovalsBanner
					pendingTimeLogsCount={pendingApprovals.pendingTimeLogsCount}
					pendingMilestonesCount={pendingApprovals.pendingMilestonesCount}
					pendingTimeLogsAmount={pendingApprovals.pendingTimeLogsAmount}
					pendingMilestonesAmount={pendingApprovals.pendingMilestonesAmount}
					pendingJobIds={pendingApprovals.pendingJobIds}
				/>

				{/* Pending Reviews Warning */}
				{subscriptionStatus?.has_pending_reviews && (
					<Alert className="border-yellow-500/50 bg-yellow-50 dark:bg-yellow-900/20">
						<AlertTriangle className="h-4 w-4 text-yellow-600" />
						<AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<span className="text-yellow-800 dark:text-yellow-200">
								You have completed jobs awaiting review. Leave a review to post
								new jobs or accept bids.
							</span>
							<Link href="/builder/reviews" className="w-full sm:w-auto">
								<Button
									size="sm"
									variant="outline"
									className="w-full border-yellow-500 text-yellow-700 hover:bg-yellow-100 sm:w-auto"
								>
									<Star className="mr-1 h-4 w-4" />
									Leave Review
								</Button>
							</Link>
						</AlertDescription>
					</Alert>
				)}

				<PageHeader
					title={`Welcome back, ${profile?.full_name?.split(" ")[0] || ""}`}
					description="Here's what's happening with your jobs"
					actions={
						<Link href="/builder/post-job">
							<Button disabled={isBlocked}>
								<Plus className="mr-2 h-4 w-4" />
								Post a Job
							</Button>
						</Link>
					}
				/>

				{/* Stats Grid */}
				<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
					<Card className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5">
						<CardContent className="px-3 py-4 sm:p-6">
							<div className="flex items-center gap-2 sm:gap-3">
								<div className="rounded-lg bg-sky-200/60 p-1.5 dark:bg-sky-500/20 sm:p-2">
									<Briefcase className="h-4 w-4 text-sky-600 dark:text-sky-400 sm:h-5 sm:w-5" />
								</div>
								<div className="min-w-0 flex-1">
									<p className="font-bold text-lg sm:text-2xl">{stats.activeJobs}</p>
									<p className="text-muted-foreground text-xs sm:text-sm">Active Jobs</p>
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
									<p className="font-bold text-lg sm:text-2xl">{stats.totalBids}</p>
									<p className="text-muted-foreground text-xs sm:text-sm">Total Bids</p>
								</div>
							</div>
						</CardContent>
					</Card>

					<Card className="bg-gradient-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5">
						<CardContent className="px-3 py-4 sm:p-6">
							<div className="flex items-center gap-2 sm:gap-3">
								<div className="rounded-lg bg-emerald-200/60 p-1.5 dark:bg-emerald-500/20 sm:p-2">
									<Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400 sm:h-5 sm:w-5" />
								</div>
								<div className="min-w-0 flex-1">
									<p className="font-bold text-lg sm:text-2xl">{stats.completedJobs}</p>
									<p className="text-muted-foreground text-xs sm:text-sm">Completed</p>
								</div>
							</div>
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

				<div className="grid gap-6 lg:grid-cols-2">
					{/* Recent Jobs */}
					<Card>
						<CardHeader className="flex flex-row items-center justify-between">
							<div className="flex items-center gap-2">
								<CardTitle className="text-lg">Recent Jobs</CardTitle>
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
							<Link
								href="/builder/jobs"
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
							) : jobs.length === 0 ? (
								<div className="py-8 text-center">
									<Briefcase className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
									<p className="text-muted-foreground">No jobs posted yet</p>
									<Link href="/builder/post-job">
										<Button variant="link" className="mt-2">
											Post your first job
										</Button>
									</Link>
								</div>
							) : (
								<div className="space-y-3">
									{jobs.map((job) => {
										const needsReview = pendingReviews.some(
											(pr) => pr.job.id === job.id,
										);

										return (
											<div
												key={job.id}
												className="rounded-lg border border-border p-3 transition-colors hover:bg-secondary/50"
											>
												<Link
													href={`/builder/jobs/${job.id}`}
													className="block"
												>
													<div className="flex items-start justify-between">
														<div>
															<p className="font-medium text-foreground">
																{job.title}
															</p>
															<p className="text-muted-foreground text-sm">
																{TRADE_TYPE_LABELS[job.trade_type]} •{" "}
																{job.location}
															</p>
														</div>
														<span
															className={`rounded-full px-2 py-1 text-xs ${
																job.status === "open"
																	? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
																	: job.status === "in_progress"
																		? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
																		: job.status === "completed"
																			? "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300"
																			: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
															}`}
														>
															{job.status.replace("_", " ")}
														</span>
													</div>
												</Link>

												{/* Review Now button for completed jobs */}
												{job.status === "completed" && needsReview && (
													<div className="mt-3 border-border border-t pt-3">
														<Link href="/builder/reviews">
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
							)}
						</CardContent>
					</Card>

					{/* Recent Bids */}
					<Card>
						<CardHeader className="flex flex-row items-center justify-between">
							<CardTitle className="text-lg">Recent Bids Received</CardTitle>
						</CardHeader>
						<CardContent>
							{loading ? (
								<div className="space-y-3">
									{[1, 2, 3].map((i) => (
										<Skeleton key={i} className="h-16" />
									))}
								</div>
							) : recentBids.length === 0 ? (
								<div className="py-8 text-center">
									<FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
									<p className="text-muted-foreground">No bids received yet</p>
									<p className="mt-1 text-sm text-muted-foreground">
										Post a job to start receiving bids
									</p>
								</div>
							) : (
								<div className="space-y-3">
									{recentBids.map((bid) => (
										<div
											key={bid.id}
											className="rounded-lg border border-border p-3"
										>
											<div className="flex items-start justify-between">
												<div>
													<p className="font-medium text-foreground">
														${getBidTotalAmount(bid).toLocaleString()}
													</p>
													<p className="text-muted-foreground text-sm">
														{bid.job?.title}
													</p>
												</div>
												<span className="text-muted-foreground text-xs">
													{formatDistanceToNow(new Date(bid.created_at), {
														addSuffix: true,
													})}
												</span>
											</div>
										</div>
									))}
								</div>
							)}
						</CardContent>
					</Card>
				</div>

				{/* Upcoming Capacity Panel */}
				<UpcomingCapacityPanel />
			</div>
	);
}

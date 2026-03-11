"use client";

import { format } from "date-fns";
import {
	ArrowRight,
	Bell,
	Briefcase,
	Calendar,
	CheckCircle2,
	Clock,
	DollarSign,
	ExternalLink,
	Eye,
	FileText,
	History,
	Mail,
	MapPin,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import ExternalJobsTab from "@/components/external-jobs/ExternalJobsTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	PayoutSummary,
	type PayoutSummaryBreakdownItem,
} from "@/components/ui/payout-summary";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useJobNotificationCounts } from "@/hooks/useJobNotificationCounts";
import { supabase } from "@/integrations/supabase/client";
import { getCommissionRate } from "@/lib/commission";
import {
	calculateCommissionWithGST,
	calculateGST,
	formatCurrency,
} from "@/lib/gst";
import {
	type Bid,
	type Job,
	TRADE_TYPE_LABELS,
	type TradeType,
} from "@/lib/types";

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

interface SiteVisitInfo {
	job_id: string;
	status: string;
}

interface BidWithJob extends Bid {
	job: Job & { builder_id: string };
	is_gst_inclusive?: boolean;
}

interface InvitedJob {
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
	builder_name: string | null;
	builder_company: string | null;
	invited_at: string;
}

export default function SubcontractorMyJobs() {
	const { profile } = useAuth();
	const [activeJobs, setActiveJobs] = useState<JobWithBid[]>([]);
	const [completedJobs, setCompletedJobs] = useState<JobWithBid[]>([]);
	const [milestones, setMilestones] = useState<Record<string, MilestoneInfo>>(
		{},
	);
	const [loading, setLoading] = useState(true);
	const jobNotificationCounts = useJobNotificationCounts();

	// Bids state
	const [bids, setBids] = useState<BidWithJob[]>([]);
	const [bidsLoading, setBidsLoading] = useState(true);
	const [bidStatusFilter, setBidStatusFilter] = useState<string>("all");
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [completedJobCountsByBuilder, setCompletedJobCountsByBuilder] =
		useState<Record<string, number>>({});
	const [siteVisits, setSiteVisits] = useState<Map<string, SiteVisitInfo>>(
		new Map(),
	);

	// Invited jobs state
	const [invitedJobs, setInvitedJobs] = useState<InvitedJob[]>([]);
	const [invitedLoading, setInvitedLoading] = useState(true);

	useEffect(() => {
		if (profile?.id) {
			fetchJobs();
			fetchBids();
			fetchGstStatus();
			fetchCompletedBuilders();
			fetchSiteVisits();
			fetchInvitedJobs();
		}
	}, [profile?.id]);

	// ---- Jobs fetching (existing) ----
	const fetchJobs = async () => {
		if (!profile?.id) return;

		try {
			const { data: bidsData, error } = await supabase
				.from("bids")
				.select(`
          id,
          amount,
          jobs (
            id, title, description, trade_type, location,
            budget_min, budget_max, status, created_at,
            start_date, end_date, builder_id
          )
        `)
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted");

			if (error) throw error;

			const builderIds = [
				...new Set(
					bidsData?.map((b) => (b.jobs as any)?.builder_id).filter(Boolean),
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

			const jobs: JobWithBid[] = (bidsData || [])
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

			jobs.sort(
				(a, b) =>
					new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
			);

			setActiveJobs(jobs.filter((j) => j.status === "in_progress"));
			setCompletedJobs(jobs.filter((j) => j.status === "completed"));

			// Fetch milestones for active jobs
			const activeIds = jobs
				.filter((j) => j.status === "in_progress")
				.map((j) => j.id);
			if (activeIds.length > 0) {
				const { data: milestonesData } = await supabase
					.from("job_milestones")
					.select("id, job_id, status")
					.in("job_id", activeIds);

				if (milestonesData) {
					const milestoneInfo: Record<string, MilestoneInfo> = {};
					activeIds.forEach((jobId) => {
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

	// ---- Bids fetching (from MyBids) ----
	const fetchBids = async () => {
		if (!profile?.id) return;
		try {
			const { data, error } = await supabase
				.from("bids")
				.select("*, job:jobs(*)")
				.eq("subcontractor_id", profile.id)
				.order("created_at", { ascending: false });

			if (!error && data) {
				// Filter out bids with null jobs to prevent render crashes
				setBids((data as BidWithJob[]).filter((b) => b.job != null));
			}
		} catch (error) {
			console.error("Error fetching bids:", error);
		} finally {
			setBidsLoading(false);
		}
	};

	const fetchGstStatus = async () => {
		if (!profile?.id) return;
		try {
			const { data } = await supabase
				.from("subcontractor_profiles")
				.select("is_gst_registered")
				.eq("profile_id", profile.id)
				.maybeSingle();
			if (data) setIsGstRegistered((data as any).is_gst_registered || false);
		} catch (error) {
			console.error("Error fetching GST status:", error);
		}
	};

	const fetchCompletedBuilders = async () => {
		if (!profile?.id) return;
		try {
			const { data } = await supabase
				.from("bids")
				.select("job:jobs!inner(builder_id, status)")
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted");
			if (data) {
				const counts: Record<string, number> = {};
				data.forEach((bid: any) => {
					if (bid.job?.status === "completed") {
						counts[bid.job.builder_id] = (counts[bid.job.builder_id] || 0) + 1;
					}
				});
				setCompletedJobCountsByBuilder(counts);
			}
		} catch (error) {
			console.error("Error fetching completed builders:", error);
		}
	};

	const fetchSiteVisits = async () => {
		if (!profile?.id) return;
		try {
			const { data } = await supabase
				.from("site_visit_requests")
				.select("job_id, status")
				.eq("subcontractor_id", profile.id)
				.order("created_at", { ascending: false });
			if (data) {
				const visitsMap = new Map<string, SiteVisitInfo>();
				const priority: Record<string, number> = {
					pending: 3,
					accepted: 2,
					rejected: 1,
				};
				data.forEach((visit: any) => {
					const existing = visitsMap.get(visit.job_id);
					if (
						!existing ||
						(priority[visit.status] || 0) > (priority[existing.status] || 0)
					) {
						visitsMap.set(visit.job_id, {
							job_id: visit.job_id,
							status: visit.status,
						});
					}
				});
				setSiteVisits(visitsMap);
			}
		} catch (error) {
			console.error("Error fetching site visits:", error);
		}
	};

	// ---- Invited jobs fetching ----
	const fetchInvitedJobs = async () => {
		if (!profile?.id) return;
		try {
			// Get all invites for this sub
			const { data: invites, error } = await supabase
				.from("job_invites")
				.select("job_id, created_at")
				.eq("subcontractor_id", profile.id)
				.order("created_at", { ascending: false });

			if (error) throw error;
			if (!invites || invites.length === 0) {
				setInvitedJobs([]);
				setInvitedLoading(false);
				return;
			}

			// Filter out jobs where the sub already has a bid
			const inviteJobIds = invites.map((i) => i.job_id);
			const { data: existingBids } = await supabase
				.from("bids")
				.select("job_id")
				.eq("subcontractor_id", profile.id)
				.in("job_id", inviteJobIds);

			const biddedJobIds = new Set((existingBids || []).map((b) => b.job_id));
			const pendingInvites = invites.filter((i) => !biddedJobIds.has(i.job_id));

			if (pendingInvites.length === 0) {
				setInvitedJobs([]);
				setInvitedLoading(false);
				return;
			}

			// Fetch job details
			const pendingJobIds = pendingInvites.map((i) => i.job_id);
			const { data: jobs } = await supabase
				.from("jobs")
				.select(
					"id, title, description, trade_type, location, budget_min, budget_max, status, created_at, start_date, builder_id",
				)
				.in("id", pendingJobIds)
				.in("status", ["open", "in_progress"]);

			if (!jobs || jobs.length === 0) {
				setInvitedJobs([]);
				setInvitedLoading(false);
				return;
			}

			// Fetch builder info
			const builderIds = [
				...new Set(jobs.map((j) => j.builder_id).filter(Boolean)),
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

			const inviteMap = new Map(
				pendingInvites.map((i) => [i.job_id, i.created_at]),
			);
			const mapped: InvitedJob[] = jobs.map((job) => {
				const builder = builderMap[job.builder_id];
				return {
					id: job.id,
					title: job.title,
					description: job.description || "",
					trade_type: job.trade_type as TradeType,
					location: job.location,
					budget_min: job.budget_min,
					budget_max: job.budget_max,
					status: job.status,
					created_at: job.created_at,
					start_date: job.start_date,
					builder_name: builder?.full_name || null,
					builder_company: builder?.company_name || null,
					invited_at: inviteMap.get(job.id) || job.created_at,
				};
			});

			mapped.sort(
				(a, b) =>
					new Date(b.invited_at).getTime() - new Date(a.invited_at).getTime(),
			);
			setInvitedJobs(mapped);
		} catch (error) {
			console.error("Error fetching invited jobs:", error);
		} finally {
			setInvitedLoading(false);
		}
	};

	const getCommissionBreakdown = (bid: BidWithJob) => {
		const isGstInclusive = (bid as any).is_gst_inclusive ?? true;
		const gstBreakdown = calculateGST(
			bid.amount,
			isGstInclusive,
			isGstRegistered,
		);
		const builderId = (bid as any).job?.builder_id;
		const completedCount = builderId
			? completedJobCountsByBuilder[builderId] || 0
			: 0;
		const rule = getCommissionRate({
			amountExGst: gstBreakdown.exGst,
			completedJobsWithBuilder: completedCount,
		});
		const commissionRate = rule.finalRate;
		const commission = calculateCommissionWithGST(
			gstBreakdown.exGst,
			commissionRate,
		);
		return {
			bidAmount: bid.amount,
			exGst: gstBreakdown.exGst,
			gstAmount: gstBreakdown.gstAmount,
			incGst: gstBreakdown.incGst,
			commissionRate,
			commissionExGst: commission.commissionExGst,
			commissionGst: commission.commissionGst,
			commissionTotal: commission.commissionIncGst,
			netPayout: commission.netToSubcontractor,
			commissionReason: rule.reason,
		};
	};

	const getStatusColor = (status: string) => {
		switch (status) {
			case "accepted":
				return "bg-green-500/10 text-green-600 border-green-500/20";
			case "rejected":
				return "bg-destructive/10 text-destructive border-destructive/20";
			case "withdrawn":
				return "bg-muted text-muted-foreground border-border";
			default:
				return "bg-accent/10 text-accent border-accent/20";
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

	// Filter bids
	const filteredBids = bids.filter((bid) => {
		if (bidStatusFilter === "all") return true;
		return bid.status === bidStatusFilter;
	});

	const pendingBidsCount = bids.filter((b) => b.status === "pending").length;

	const JobCard = ({
		job,
		showMilestones = false,
	}: {
		job: JobWithBid;
		showMilestones?: boolean;
	}) => {
		const milestoneInfo = milestones[job.id];
		const unreadCount = jobNotificationCounts[job.id] || 0;

		return (
			<Card className="transition-shadow hover:shadow-md">
				<CardContent className="p-6">
					<div className="flex flex-col gap-4">
						<div className="flex items-start justify-between">
							<div className="flex-1">
								<div className="mb-2 flex items-center gap-2">
									<h3 className="font-semibold text-lg">{job.title}</h3>
									{getStatusBadge(job.status)}
									{unreadCount > 0 && (
										<Badge
											variant="destructive"
											className="gap-1 px-2 py-0.5 text-xs"
										>
											<Bell className="h-3 w-3" />
											{unreadCount}
										</Badge>
									)}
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
									${(job.bid_amount ?? 0).toLocaleString()}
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
			<div className="space-y-6">
				<Skeleton className="h-8 w-48" />
				<div className="space-y-4">
					{[1, 2, 3].map((i) => (
						<Skeleton key={i} className="h-48 w-full" />
					))}
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl">My Jobs</h1>
				<p className="text-muted-foreground">
					Manage your active jobs, bids, and work history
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
					<TabsTrigger value="invited" className="gap-2">
						<Mail className="h-4 w-4" />
						Invited
						{invitedJobs.length > 0 && (
							<Badge variant="secondary" className="ml-1">
								{invitedJobs.length}
							</Badge>
						)}
					</TabsTrigger>
					<TabsTrigger value="bids" className="gap-2">
						<FileText className="h-4 w-4" />
						My Bids
						{pendingBidsCount > 0 && (
							<Badge variant="secondary" className="ml-1">
								{pendingBidsCount}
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
					<TabsTrigger value="external" className="gap-2">
						<ExternalLink className="h-4 w-4" />
						External Jobs
					</TabsTrigger>
				</TabsList>

				{/* Active Jobs Tab */}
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
									<Link href="/subcontractor/jobs">Browse Available Jobs</Link>
								</Button>
							</CardContent>
						</Card>
					) : (
						activeJobs.map((job) => (
							<JobCard key={job.id} job={job} showMilestones />
						))
					)}
				</TabsContent>

				{/* Bids Tab */}
				<TabsContent value="bids" className="space-y-4">
					<div className="flex items-center justify-between">
						<Select value={bidStatusFilter} onValueChange={setBidStatusFilter}>
							<SelectTrigger className="w-[180px]">
								<SelectValue placeholder="Filter by status" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">All Bids</SelectItem>
								<SelectItem value="pending">Pending</SelectItem>
								<SelectItem value="accepted">Accepted</SelectItem>
								<SelectItem value="rejected">Unsuccessful</SelectItem>
								<SelectItem value="withdrawn">Withdrawn</SelectItem>
							</SelectContent>
						</Select>
					</div>

					{bidsLoading ? (
						<div className="grid gap-4">
							{[...Array(3)].map((_, i) => (
								<Card key={i}>
									<CardContent className="p-6">
										<Skeleton className="mb-4 h-6 w-1/3" />
										<Skeleton className="mb-2 h-4 w-full" />
										<Skeleton className="h-4 w-2/3" />
									</CardContent>
								</Card>
							))}
						</div>
					) : filteredBids.length === 0 ? (
						<Card>
							<CardContent className="p-12 text-center">
								<p className="mb-4 text-muted-foreground">
									{bids.length === 0
										? "You haven't submitted any bids yet"
										: "No bids match this filter"}
								</p>
								{bids.length === 0 && (
									<Button asChild>
										<Link href="/subcontractor/jobs">
											Browse Available Jobs
										</Link>
									</Button>
								)}
							</CardContent>
						</Card>
					) : (
						<div className="grid gap-4">
							{filteredBids.map((bid) => {
								const breakdown =
									bid.status === "accepted"
										? getCommissionBreakdown(bid)
										: null;
								const siteVisit = bid.job_id
									? siteVisits.get(bid.job_id)
									: null;
								const unreadCount = bid.job_id
									? jobNotificationCounts[bid.job_id] || 0
									: 0;

								return (
									<Card
										key={bid.id}
										className="transition-colors hover:border-foreground/20"
									>
										<CardHeader className="pb-2">
											<div className="flex items-start justify-between gap-4">
												<div>
													<CardTitle className="text-lg">
														{bid.job?.title || "Job"}
													</CardTitle>
													<div className="mt-1 flex flex-wrap gap-1">
														{bid.job && (
															<Badge variant="secondary">
																{
																	TRADE_TYPE_LABELS[
																		bid.job.trade_type as TradeType
																	]
																}
															</Badge>
														)}
														{siteVisit && (
															<Badge
																variant="outline"
																className={
																	siteVisit.status === "accepted"
																		? "border-green-500/20 bg-green-500/10 text-green-600"
																		: siteVisit.status === "rejected"
																			? "border-destructive/20 bg-destructive/10 text-destructive"
																			: "border-blue-500/20 bg-blue-500/10 text-blue-600"
																}
															>
																<Eye className="mr-1 h-3 w-3" />
																Site Visit{" "}
																{siteVisit.status.charAt(0).toUpperCase() +
																	siteVisit.status.slice(1)}
															</Badge>
														)}
													</div>
												</div>
												<div className="flex items-center gap-2">
													{unreadCount > 0 && (
														<Badge
															variant="destructive"
															className="gap-1 px-2 py-0.5 text-xs"
														>
															<Bell className="h-3 w-3" />
															{unreadCount}
														</Badge>
													)}
													<Badge className={getStatusColor(bid.status)}>
														{bid.status === "rejected"
															? "Unsuccessful"
															: bid.status.charAt(0).toUpperCase() +
																bid.status.slice(1)}
													</Badge>
												</div>
											</div>
										</CardHeader>
										<CardContent>
											<div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
												<div className="flex items-center gap-2 text-sm">
													<DollarSign className="h-4 w-4 text-muted-foreground" />
													<span className="font-medium text-foreground">
														${(bid.amount ?? 0).toLocaleString()}
													</span>
												</div>
												{bid.estimated_days && (
													<div className="flex items-center gap-2 text-sm">
														<Clock className="h-4 w-4 text-muted-foreground" />
														<span className="text-muted-foreground">
															{bid.estimated_days} days
														</span>
													</div>
												)}
												{bid.job?.location && (
													<div className="flex items-center gap-2 text-sm">
														<MapPin className="h-4 w-4 text-muted-foreground" />
														<span className="text-muted-foreground">
															{bid.job.location}
														</span>
													</div>
												)}
												<div className="flex items-center gap-2 text-sm">
													<Calendar className="h-4 w-4 text-muted-foreground" />
													<span className="text-muted-foreground">
														{format(new Date(bid.created_at), "dd MMM yyyy")}
													</span>
												</div>
											</div>

											{bid.status === "accepted" &&
												breakdown &&
												(() => {
													const feeIncGst = breakdown.commissionTotal;
													const youGetPaidNet =
														Math.round((breakdown.incGst - feeIncGst) * 100) /
														100;
													const breakdownItems: PayoutSummaryBreakdownItem[] = [
														{
															label: "BuildMatch fee rate",
															value: `${Number.parseFloat((breakdown.commissionRate * 100).toFixed(1))}%`,
															hint:
																breakdown.commissionReason === "tier_large"
																	? "Reduced rate — jobs over $150k"
																	: breakdown.commissionReason === "tier_mid"
																		? "Reduced rate — jobs $75k–$150k"
																		: "Standard rate",
														},
														...(isGstRegistered
															? [
																	{
																		label: "Your quote (before GST)",
																		value: breakdown.exGst,
																	},
																	{
																		label: "GST (10%)",
																		value: breakdown.gstAmount,
																	},
																]
															: []),
														{
															label: "Builder pays (incl GST)",
															value: breakdown.incGst,
														},
														{
															label: "BuildMatch fee (incl GST)",
															value: feeIncGst,
														},
														{
															label: "You get paid (net)",
															value: youGetPaidNet,
														},
													];
													return (
														<div className="mb-4 space-y-2">
															{breakdown.commissionReason !==
																"tier_standard" && (
																<div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 p-2.5">
																	<span className="font-semibold text-green-600 text-sm">
																		🎉 Lower fee:{" "}
																		{Number.parseFloat(
																			(breakdown.commissionRate * 100).toFixed(
																				1,
																			),
																		)}
																		%
																	</span>
																	<span className="text-muted-foreground text-xs">
																		{breakdown.commissionReason === "tier_large"
																			? "Reduced from 10% — jobs over $150k"
																			: "Reduced from 10% — jobs $75k–$150k"}
																	</span>
																</div>
															)}
															<PayoutSummary
																builderPaysIncGst={breakdown.incGst}
																buildMatchFeeIncGst={feeIncGst}
																youGetPaidNet={youGetPaidNet}
																breakdownItems={breakdownItems}
															/>
														</div>
													);
												})()}

											{bid.message && (
												<p className="mb-4 line-clamp-2 text-muted-foreground text-sm">
													"{bid.message}"
												</p>
											)}

											<Button asChild variant="outline" size="sm">
												<Link href={`/subcontractor/jobs/${bid.job_id}`}>
													View Job Details
												</Link>
											</Button>
										</CardContent>
									</Card>
								);
							})}
						</div>
					)}
				</TabsContent>

				{/* Invited Jobs Tab */}
				<TabsContent value="invited" className="space-y-4">
					{invitedLoading ? (
						<div className="grid gap-4">
							{[1, 2].map((i) => (
								<Card key={i}>
									<CardContent className="p-6">
										<Skeleton className="mb-4 h-6 w-1/3" />
										<Skeleton className="mb-2 h-4 w-full" />
										<Skeleton className="h-4 w-2/3" />
									</CardContent>
								</Card>
							))}
						</div>
					) : invitedJobs.length === 0 ? (
						<Card>
							<CardContent className="py-12 text-center">
								<Mail className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
								<h3 className="mb-2 font-medium text-lg">No Invitations</h3>
								<p className="mb-4 text-muted-foreground">
									You don't have any pending job invitations right now.
								</p>
								<Button asChild>
									<Link href="/subcontractor/jobs">Browse Available Jobs</Link>
								</Button>
							</CardContent>
						</Card>
					) : (
						<div className="grid gap-4">
							{invitedJobs.map((job) => (
								<Card
									key={job.id}
									className="border-primary/20 transition-shadow hover:shadow-md"
								>
									<CardContent className="p-6">
										<div className="flex flex-col gap-4">
											<div className="flex items-start justify-between">
												<div className="flex-1">
													<div className="mb-2 flex items-center gap-2">
														<h3 className="font-semibold text-lg">
															{job.title}
														</h3>
														<Badge className="border-primary/20 bg-primary/10 text-primary">
															<Mail className="mr-1 h-3 w-3" />
															Invited
														</Badge>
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
														{TRADE_TYPE_LABELS[job.trade_type] ||
															job.trade_type}
													</span>
												</div>
												<div className="flex items-center gap-2 text-muted-foreground">
													<MapPin className="h-4 w-4" />
													<span>{job.location}</span>
												</div>
												<div className="flex items-center gap-2 text-muted-foreground">
													<DollarSign className="h-4 w-4" />
													<span className="font-medium text-foreground">
														{job.budget_min != null && job.budget_max != null
															? `$${job.budget_min.toLocaleString()} – $${job.budget_max.toLocaleString()}`
															: "Budget not specified"}
													</span>
												</div>
												{job.builder_company && (
													<div className="flex items-center gap-2 text-muted-foreground">
														<span>Builder: {job.builder_company}</span>
													</div>
												)}
											</div>
											<div className="flex items-center justify-between border-t pt-2">
												<span className="text-muted-foreground text-xs">
													Invited{" "}
													{format(new Date(job.invited_at), "dd MMM yyyy")}
												</span>
												<Button asChild size="sm">
													<Link href={`/subcontractor/jobs/${job.id}`}>
														View & Bid
														<ArrowRight className="ml-2 h-4 w-4" />
													</Link>
												</Button>
											</div>
										</div>
									</CardContent>
								</Card>
							))}
						</div>
					)}
				</TabsContent>

				{/* Job History Tab */}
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
				{/* External Jobs Tab */}
				<TabsContent value="external">
					<ExternalJobsTab />
				</TabsContent>
			</Tabs>
		</div>
	);
}

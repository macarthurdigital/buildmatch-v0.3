import { format, startOfDay, subDays } from "date-fns";
import {
	Activity,
	ArrowDownRight,
	ArrowUpRight,
	Briefcase,
	DollarSign,
	TrendingUp,
	Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logger } from "@/lib/logger";

interface AnalyticsData {
	totalUsers: number;
	totalBuilders: number;
	totalSubcontractors: number;
	totalJobs: number;
	openJobs: number;
	inProgressJobs: number;
	completedJobs: number;
	totalBids: number;
	acceptedBids: number;
	totalJobValue: number;
	completedJobValue: number;
	monthlySubscriptionRevenue: number;
	/** Platform fee revenue from succeeded payments (all time), in dollars */
	platformRevenueDollars: number;
	// Trends (last 30 days)
	newUsersThisMonth: number;
	newJobsThisMonth: number;
	newBidsThisMonth: number;
	// Recent activity
	recentSignups: { name: string; role: string; date: string }[];
	recentJobs: { title: string; builder: string; date: string }[];
}

export default function PlatformAnalyticsTab() {
	const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
	const [loading, setLoading] = useState(true);
	const { session } = useAuth();

	useEffect(() => {
		fetchAnalytics();
	}, [session?.access_token]);

	const fetchAnalytics = async () => {
		try {
			const thirtyDaysAgo = subDays(new Date(), 30).toISOString();

			// Platform revenue from API (admin-only; requires auth header)
			let platformRevenueDollars = 0;
			if (session?.access_token) {
				try {
					const res = await fetch("/api/admin/analytics/platform-revenue", {
						headers: { Authorization: `Bearer ${session.access_token}` },
					});
					if (res.ok) {
						const data = await res.json();
						platformRevenueDollars = Number(data.totalPlatformFeeDollars ?? 0);
					}
				} catch (e) {
					logger.warn("Failed to fetch platform revenue:", e);
				}
			}

			// Fetch all data in parallel
			const [
				profilesResult,
				jobsResult,
				bidsResult,
				subscriptionsResult,
				recentProfilesResult,
				recentJobsResult,
			] = await Promise.all([
				supabase.from("profiles").select("id, role, created_at"),
				supabase.from("jobs").select("id, status, created_at, builder_id"),
				supabase.from("bids").select("id, status, amount, created_at"),
				supabase
					.from("subscriptions")
					.select("id, plan_type, status, current_period_end"),
				supabase
					.from("profiles")
					.select("full_name, role, created_at")
					.order("created_at", { ascending: false })
					.limit(5),
				supabase
					.from("jobs")
					.select(
						"title, created_at, builder:profiles!jobs_builder_id_fkey(full_name)",
					)
					.order("created_at", { ascending: false })
					.limit(5),
			]);

			const profiles = profilesResult.data || [];
			const jobs = jobsResult.data || [];
			const bids = bidsResult.data || [];
			const subscriptions = subscriptionsResult.data || [];

			// Calculate totals
			const totalBuilders = profiles.filter((p) => p.role === "builder").length;
			const totalSubcontractors = profiles.filter(
				(p) => p.role === "subcontractor",
			).length;

			const openJobs = jobs.filter((j) => j.status === "open").length;
			const inProgressJobs = jobs.filter(
				(j) => j.status === "in_progress",
			).length;
			const completedJobs = jobs.filter((j) => j.status === "completed").length;

			const acceptedBids = bids.filter((b) => b.status === "accepted");
			const totalJobValue = acceptedBids.reduce((sum, b) => sum + b.amount, 0);

			// Completed job value (bids accepted for completed jobs)
			const completedJobIds = new Set(
				jobs.filter((j) => j.status === "completed").map((j) => j.id),
			);
			// Note: We'd need to join bids with jobs properly, for now use estimate
			const completedJobValue =
				totalJobValue * (completedJobs / Math.max(acceptedBids.length, 1));

			// Monthly subscription revenue
			const now = new Date();
			const activeSubscriptions = subscriptions.filter(
				(s) => s.status === "active" && new Date(s.current_period_end) > now,
			);
			const monthlyRevenue = activeSubscriptions.reduce((sum, s) => {
				if (s.plan_type === "premium") return sum + 250;
				if (s.plan_type === "pro") return sum + 99;
				return sum + 29; // Subcontractor premium
			}, 0);

			// Trends (last 30 days)
			const newUsersThisMonth = profiles.filter(
				(p) => p.created_at >= thirtyDaysAgo,
			).length;
			const newJobsThisMonth = jobs.filter(
				(j) => j.created_at >= thirtyDaysAgo,
			).length;
			const newBidsThisMonth = bids.filter(
				(b) => b.created_at >= thirtyDaysAgo,
			).length;

			// Recent activity
			const recentSignups = (recentProfilesResult.data || []).map((p) => ({
				name: p.full_name,
				role: p.role,
				date: p.created_at,
			}));

			const recentJobs = (recentJobsResult.data || []).map((j) => ({
				title: j.title,
				builder: (j.builder as any)?.full_name || "Unknown",
				date: j.created_at,
			}));

			setAnalytics({
				totalUsers: profiles.length,
				totalBuilders,
				totalSubcontractors,
				totalJobs: jobs.length,
				openJobs,
				inProgressJobs,
				completedJobs,
				totalBids: bids.length,
				acceptedBids: acceptedBids.length,
				totalJobValue,
				completedJobValue,
				monthlySubscriptionRevenue: monthlyRevenue,
				platformRevenueDollars,
				newUsersThisMonth,
				newJobsThisMonth,
				newBidsThisMonth,
				recentSignups,
				recentJobs,
			});
		} catch (error) {
			logger.error("Error fetching analytics:", error);
		} finally {
			setLoading(false);
		}
	};

	if (loading) {
		return (
			<Card>
				<CardContent className="py-8">
					<div className="flex justify-center">
						<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
					</div>
				</CardContent>
			</Card>
		);
	}

	if (!analytics) return null;

	return (
		<div className="space-y-6">
			{/* Key Metrics */}
			<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
				<Card className="bg-gradient-to-br from-primary/10 to-primary/5">
					<CardHeader className="pb-2">
						<CardTitle className="flex items-center gap-2 font-medium text-muted-foreground text-sm">
							<Users className="h-4 w-4" />
							Total Users
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-3xl">{analytics.totalUsers}</div>
						<div className="mt-1 flex items-center gap-1 text-green-600 text-sm">
							<ArrowUpRight className="h-4 w-4" />+{analytics.newUsersThisMonth}{" "}
							this month
						</div>
					</CardContent>
				</Card>

				<Card className="bg-gradient-to-br from-blue-500/10 to-blue-500/5">
					<CardHeader className="pb-2">
						<CardTitle className="flex items-center gap-2 font-medium text-muted-foreground text-sm">
							<Briefcase className="h-4 w-4" />
							Total Jobs
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-3xl">{analytics.totalJobs}</div>
						<div className="mt-1 flex items-center gap-1 text-green-600 text-sm">
							<ArrowUpRight className="h-4 w-4" />+{analytics.newJobsThisMonth}{" "}
							this month
						</div>
					</CardContent>
				</Card>

				<Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5">
					<CardHeader className="pb-2">
						<CardTitle className="flex items-center gap-2 font-medium text-muted-foreground text-sm">
							<DollarSign className="h-4 w-4" />
							Total Job Value
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-3xl">
							${(analytics.totalJobValue / 1000).toFixed(0)}k
						</div>
						<p className="mt-1 text-muted-foreground text-xs">
							From accepted bids
						</p>
					</CardContent>
				</Card>

				<Card className="bg-gradient-to-br from-green-500/10 to-green-500/5">
					<CardHeader className="pb-2">
						<CardTitle className="flex items-center gap-2 font-medium text-muted-foreground text-sm">
							<TrendingUp className="h-4 w-4" />
							Monthly Revenue
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-3xl">
							${analytics.monthlySubscriptionRevenue.toLocaleString()}
						</div>
						<p className="mt-1 text-muted-foreground text-xs">
							From subscriptions
						</p>
					</CardContent>
				</Card>

				<Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/5">
					<CardHeader className="pb-2">
						<CardTitle className="flex items-center gap-2 font-medium text-muted-foreground text-sm">
							<DollarSign className="h-4 w-4" />
							Platform Revenue
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-3xl">
							${analytics.platformRevenueDollars.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
						</div>
						<p className="mt-1 text-muted-foreground text-xs">
							From payment fees (all time)
						</p>
					</CardContent>
				</Card>
			</div>

			{/* Detailed Stats */}
			<div className="grid gap-6 md:grid-cols-3">
				{/* User Breakdown */}
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<Users className="h-5 w-5" />
							User Breakdown
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Builders</span>
							<span className="font-bold">{analytics.totalBuilders}</span>
						</div>
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Subcontractors</span>
							<span className="font-bold">{analytics.totalSubcontractors}</span>
						</div>
						<div className="border-t pt-2">
							<div className="flex items-center justify-between">
								<span className="text-muted-foreground">New this month</span>
								<span className="font-bold text-green-600">
									+{analytics.newUsersThisMonth}
								</span>
							</div>
						</div>
					</CardContent>
				</Card>

				{/* Job Status */}
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<Briefcase className="h-5 w-5" />
							Job Status
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Open</span>
							<span className="font-bold text-primary">
								{analytics.openJobs}
							</span>
						</div>
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">In Progress</span>
							<span className="font-bold text-amber-600">
								{analytics.inProgressJobs}
							</span>
						</div>
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Completed</span>
							<span className="font-bold text-green-600">
								{analytics.completedJobs}
							</span>
						</div>
						<div className="border-t pt-2">
							<div className="flex items-center justify-between">
								<span className="text-muted-foreground">Bids submitted</span>
								<span className="font-bold">{analytics.totalBids}</span>
							</div>
							<div className="mt-2 flex items-center justify-between">
								<span className="text-muted-foreground">Bids accepted</span>
								<span className="font-bold text-green-600">
									{analytics.acceptedBids}
								</span>
							</div>
						</div>
					</CardContent>
				</Card>

				{/* Revenue */}
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<DollarSign className="h-5 w-5" />
							Revenue Metrics
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Total job value</span>
							<span className="font-bold">
								${analytics.totalJobValue.toLocaleString()}
							</span>
						</div>
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Completed value</span>
							<span className="font-bold text-green-600">
								${analytics.completedJobValue.toLocaleString()}
							</span>
						</div>
						<div className="flex items-center justify-between">
							<span className="text-muted-foreground">Platform revenue (fees)</span>
							<span className="font-bold">
								${analytics.platformRevenueDollars.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
							</span>
						</div>
						<div className="border-t pt-2">
							<div className="flex items-center justify-between">
								<span className="text-muted-foreground">
									Monthly subscriptions
								</span>
								<span className="font-bold text-primary">
									${analytics.monthlySubscriptionRevenue}/mo
								</span>
							</div>
						</div>
					</CardContent>
				</Card>
			</div>

			{/* Recent Activity */}
			<div className="grid gap-6 md:grid-cols-2">
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<Activity className="h-5 w-5" />
							Recent Signups
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="space-y-3">
							{analytics.recentSignups.map((signup, i) => (
								<div
									key={i}
									className="flex items-center justify-between border-b py-2 last:border-0"
								>
									<div>
										<p className="font-medium">{signup.name}</p>
										<p className="text-muted-foreground text-xs capitalize">
											{signup.role}
										</p>
									</div>
									<span className="text-muted-foreground text-sm">
										{format(new Date(signup.date), "dd MMM")}
									</span>
								</div>
							))}
							{analytics.recentSignups.length === 0 && (
								<p className="py-4 text-center text-muted-foreground">
									No recent signups
								</p>
							)}
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<Briefcase className="h-5 w-5" />
							Recent Jobs Posted
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="space-y-3">
							{analytics.recentJobs.map((job, i) => (
								<div
									key={i}
									className="flex items-center justify-between border-b py-2 last:border-0"
								>
									<div>
										<p className="font-medium">{job.title}</p>
										<p className="text-muted-foreground text-xs">
											by {job.builder}
										</p>
									</div>
									<span className="text-muted-foreground text-sm">
										{format(new Date(job.date), "dd MMM")}
									</span>
								</div>
							))}
							{analytics.recentJobs.length === 0 && (
								<p className="py-4 text-center text-muted-foreground">
									No recent jobs
								</p>
							)}
						</div>
					</CardContent>
				</Card>
			</div>
		</div>
	);
}

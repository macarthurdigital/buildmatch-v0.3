import { format } from "date-fns";
import { Briefcase, Clock, Crown, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { BuilderProfileLink } from "@/components/profile/BuilderProfileLink";

interface BuilderSubscriptionData {
	id: string;
	full_name: string;
	email: string;
	company_name: string | null;
	created_at: string;
	trial_started_at: string | null;
	// Subscription data
	subscription_id: string | null;
	plan_type: string;
	subscription_status: string | null;
	current_period_end: string | null;
	// Usage data
	job_count: number;
	monthly_volume: number;
	trial_days_remaining: number;
}

export default function BuilderSubscriptionsTab() {
	const [builders, setBuilders] = useState<BuilderSubscriptionData[]>([]);
	const [loading, setLoading] = useState(true);
	const [stats, setStats] = useState({
		totalBuilders: 0,
		starterCount: 0,
		proCount: 0,
		premiumCount: 0,
		totalMonthlyRevenue: 0,
	});

	useEffect(() => {
		fetchBuilderSubscriptions();
	}, []);

	const fetchBuilderSubscriptions = async () => {
		try {
			// Fetch all builders with their subscriptions
			const { data: buildersData, error: buildersError } = await supabase
				.from("profiles")
				.select(`
          id,
          full_name,
          email,
          company_name,
          created_at,
          trial_started_at,
          subscriptions (
            id,
            plan_type,
            status,
            current_period_end
          )
        `)
				.eq("role", "builder")
				.order("created_at", { ascending: false });

			if (buildersError) throw buildersError;

			// Fetch job counts and volumes for each builder
			const builderIds = buildersData?.map((b) => b.id) || [];

			const { data: jobsData } = await supabase
				.from("jobs")
				.select("builder_id, id, status, updated_at")
				.in("builder_id", builderIds);

			const { data: bidsData } = await supabase
				.from("bids")
				.select("job_id, amount, status")
				.eq("status", "accepted");

			// Calculate usage per builder
			const now = new Date();
			const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

			const processedBuilders: BuilderSubscriptionData[] = (
				buildersData || []
			).map((builder) => {
				const subscription = Array.isArray(builder.subscriptions)
					? builder.subscriptions[0]
					: builder.subscriptions;

				// Count total jobs
				const builderJobs =
					jobsData?.filter((j) => j.builder_id === builder.id) || [];
				const jobCount = builderJobs.length;

				// Calculate monthly volume (completed jobs in last 30 days)
				const completedJobIds = builderJobs
					.filter(
						(j) =>
							j.status === "completed" &&
							new Date(j.updated_at) >= thirtyDaysAgo,
					)
					.map((j) => j.id);

				const monthlyVolume =
					bidsData
						?.filter((b) => completedJobIds.includes(b.job_id))
						.reduce((sum, b) => sum + b.amount, 0) || 0;

				// Calculate trial days remaining
				const trialStart = builder.trial_started_at
					? new Date(builder.trial_started_at)
					: new Date(builder.created_at);
				const daysSinceTrialStart = Math.floor(
					(now.getTime() - trialStart.getTime()) / (1000 * 60 * 60 * 24),
				);
				const trialDaysRemaining = Math.max(0, 90 - daysSinceTrialStart);

				// Determine plan type
				let planType = "starter";
				if (
					subscription?.status === "active" &&
					subscription?.current_period_end &&
					new Date(subscription.current_period_end) > now
				) {
					planType = subscription.plan_type || "premium";
				}

				return {
					id: builder.id,
					full_name: builder.full_name,
					email: builder.email,
					company_name: builder.company_name,
					created_at: builder.created_at,
					trial_started_at: builder.trial_started_at,
					subscription_id: subscription?.id || null,
					plan_type: planType,
					subscription_status: subscription?.status || null,
					current_period_end: subscription?.current_period_end || null,
					job_count: jobCount,
					monthly_volume: monthlyVolume,
					trial_days_remaining: trialDaysRemaining,
				};
			});

			setBuilders(processedBuilders);

			// Calculate stats
			const starterCount = processedBuilders.filter(
				(b) => b.plan_type === "starter",
			).length;
			const proCount = processedBuilders.filter(
				(b) => b.plan_type === "pro",
			).length;
			const premiumCount = processedBuilders.filter(
				(b) => b.plan_type === "premium",
			).length;
			const totalMonthlyRevenue = proCount * 99 + premiumCount * 250;

			setStats({
				totalBuilders: processedBuilders.length,
				starterCount,
				proCount,
				premiumCount,
				totalMonthlyRevenue,
			});
		} catch (error) {
			logger.error("Error fetching builder subscriptions:", error);
		} finally {
			setLoading(false);
		}
	};

	const getTierBadge = (planType: string) => {
		switch (planType) {
			case "premium":
				return (
					<Badge className="bg-amber-500 hover:bg-amber-600">
						<Crown className="mr-1 h-3 w-3" />
						Premium
					</Badge>
				);
			case "pro":
				return (
					<Badge className="bg-primary">
						<TrendingUp className="mr-1 h-3 w-3" />
						Pro
					</Badge>
				);
			default:
				return <Badge variant="secondary">Starter</Badge>;
		}
	};

	const getUsageStatus = (builder: BuilderSubscriptionData) => {
		if (builder.plan_type === "premium")
			return { status: "Unlimited", color: "text-green-600" };

		if (builder.plan_type === "pro") {
			if (builder.monthly_volume >= 150000)
				return { status: "Upgrade Required", color: "text-destructive" };
			const volumePercent = (builder.monthly_volume / 150000) * 100;
			if (volumePercent >= 80)
				return { status: "Near Limit", color: "text-amber-600" };
			return { status: "Good", color: "text-green-600" };
		}

		// Starter
		if (builder.job_count >= 3)
			return { status: "Job Limit Reached", color: "text-destructive" };
		if (builder.trial_days_remaining <= 0)
			return { status: "Trial Expired", color: "text-destructive" };
		if (builder.trial_days_remaining <= 14)
			return { status: "Trial Ending Soon", color: "text-amber-600" };
		return { status: "Active Trial", color: "text-green-600" };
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

	return (
		<div className="space-y-6">
			{/* Stats Overview */}
			<div className="grid grid-cols-2 gap-4 md:grid-cols-5">
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Total Builders
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl">{stats.totalBuilders}</div>
					</CardContent>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Starter (Free)
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl">{stats.starterCount}</div>
					</CardContent>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Pro ($99/mo)
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl text-primary">
							{stats.proCount}
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Premium ($250/mo)
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl text-amber-500">
							{stats.premiumCount}
						</div>
					</CardContent>
				</Card>
				<Card className="bg-primary/5">
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Monthly Revenue
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl text-primary">
							${stats.totalMonthlyRevenue.toLocaleString()}
						</div>
					</CardContent>
				</Card>
			</div>

			{/* Builders Table */}
			<Card>
				<CardHeader>
					<CardTitle>Builder Subscriptions & Usage</CardTitle>
				</CardHeader>
				<CardContent>
					{builders.length === 0 ? (
						<div className="py-8 text-center text-muted-foreground">
							No builders found
						</div>
					) : (
						<>
							{/* Accordion view for small screens */}
							<div className="min-w-0 md:hidden">
								<Accordion type="single" collapsible className="w-full rounded-md border">
									{builders.map((builder) => {
										const usageStatus = getUsageStatus(builder);
										return (
											<AccordionItem key={builder.id} value={builder.id}>
												<AccordionTrigger className="min-w-0 px-4">
													<div className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
														<div className="min-w-0">
															<p className="truncate font-medium">
																<BuilderProfileLink
																	profileId={builder.id}
																	displayName={builder.full_name}
																	companyName={builder.company_name}
																/>
															</p>
															<p className="truncate text-muted-foreground text-xs">
																{builder.email}
															</p>
														</div>
														<div className="shrink-0">
															{getTierBadge(builder.plan_type)}
														</div>
													</div>
												</AccordionTrigger>
												<AccordionContent className="px-4 pb-4">
													<div className="space-y-2 text-sm">
														<div>
															<span className="text-muted-foreground">Company:</span>{" "}
															{builder.company_name || "—"}
														</div>
														<div>
															<span className="text-muted-foreground">Jobs posted:</span>{" "}
															{builder.plan_type === "starter"
																? `${builder.job_count} / 3`
																: builder.job_count}
														</div>
														<div>
															<span className="text-muted-foreground">Monthly volume:</span>{" "}
															<span className="font-medium">
																${builder.monthly_volume.toLocaleString()}
															</span>
															{builder.plan_type === "pro" && (
																<span className="text-muted-foreground text-xs">
																	{" "}
																	/ $150k
																</span>
															)}
														</div>
														<div>
															<span className="text-muted-foreground">Trial days:</span>{" "}
															{builder.plan_type === "starter" ? (
																<span
																	className={
																		builder.trial_days_remaining <= 14
																			? "text-amber-600"
																			: ""
																	}
																>
																	{builder.trial_days_remaining} days
																</span>
															) : (
																<span className="text-muted-foreground">N/A</span>
															)}
														</div>
														<div>
															<span className="text-muted-foreground">Status:</span>{" "}
															<span className={usageStatus.color}>
																{usageStatus.status}
															</span>
														</div>
														<div>
															<span className="text-muted-foreground">Expires:</span>{" "}
															{builder.current_period_end
																? format(
																		new Date(builder.current_period_end),
																		"dd MMM yyyy",
																	)
																: "—"}
														</div>
													</div>
												</AccordionContent>
											</AccordionItem>
										);
									})}
								</Accordion>
							</div>

							{/* Table view for medium screens and up */}
							<div className="hidden overflow-x-auto md:block">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Builder</TableHead>
											<TableHead>Company</TableHead>
											<TableHead>Plan</TableHead>
											<TableHead>Jobs Posted</TableHead>
											<TableHead>Monthly Volume</TableHead>
											<TableHead>Trial Days</TableHead>
											<TableHead>Status</TableHead>
											<TableHead>Expires</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{builders.map((builder) => {
											const usageStatus = getUsageStatus(builder);
											return (
												<TableRow key={builder.id}>
													<TableCell>
														<div>
															<p className="font-medium">
																<BuilderProfileLink
																	profileId={builder.id}
																	displayName={builder.full_name}
																	companyName={builder.company_name}
																/>
															</p>
															<p className="text-muted-foreground text-xs">
																{builder.email}
															</p>
														</div>
													</TableCell>
													<TableCell>{builder.company_name || "-"}</TableCell>
													<TableCell>{getTierBadge(builder.plan_type)}</TableCell>
													<TableCell>
														<div className="flex items-center gap-2">
															<Briefcase className="h-4 w-4 text-muted-foreground" />
															<span>{builder.job_count}</span>
															{builder.plan_type === "starter" && (
																<span className="text-muted-foreground text-xs">
																	/ 3
																</span>
															)}
														</div>
														{builder.plan_type === "starter" &&
															builder.job_count > 0 && (
																<Progress
																	value={(builder.job_count / 3) * 100}
																	className="mt-1 h-1"
																/>
															)}
													</TableCell>
													<TableCell>
														<div>
															<span className="font-medium">
																${builder.monthly_volume.toLocaleString()}
															</span>
															{builder.plan_type === "pro" && (
																<>
																	<span className="text-muted-foreground text-xs">
																		{" "}
																		/ $150k
																	</span>
																	<Progress
																		value={(builder.monthly_volume / 150000) * 100}
																		className="mt-1 h-1"
																	/>
																</>
															)}
														</div>
													</TableCell>
													<TableCell>
														{builder.plan_type === "starter" ? (
															<div className="flex items-center gap-1">
																<Clock className="h-4 w-4 text-muted-foreground" />
																<span
																	className={
																		builder.trial_days_remaining <= 14
																			? "text-amber-600"
																			: ""
																	}
																>
																	{builder.trial_days_remaining} days
																</span>
															</div>
														) : (
															<span className="text-muted-foreground">N/A</span>
														)}
													</TableCell>
													<TableCell>
														<span className={usageStatus.color}>
															{usageStatus.status}
														</span>
													</TableCell>
													<TableCell>
														{builder.current_period_end ? (
															format(
																new Date(builder.current_period_end),
																"dd MMM yyyy",
															)
														) : (
															<span className="text-muted-foreground">-</span>
														)}
													</TableCell>
												</TableRow>
											);
										})}
									</TableBody>
								</Table>
							</div>
						</>
					)}
				</CardContent>
			</Card>
		</div>
	);
}

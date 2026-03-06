import { format } from "date-fns";
import { AlertTriangle, CheckCircle, Crown, Shield, Star } from "lucide-react";
import { useEffect, useState } from "react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { SubcontractorProfileLink } from "@/components/profile/SubcontractorProfileLink";

interface SubcontractorData {
	id: string;
	profile_id: string;
	full_name: string;
	email: string;
	company_name: string | null;
	phone: string | null;
	trades: string[];
	years_experience: number | null;
	insurance_provider: string | null;
	insurance_expiry: string | null;
	license_number: string | null;
	application_status: string;
	created_at: string;
	// Subscription
	has_premium: boolean;
	subscription_status: string | null;
	// Stats
	total_bids: number;
	accepted_bids: number;
	win_rate: number;
	avg_rating: number;
	total_reviews: number;
	jobs_completed: number;
}

export default function SubcontractorDetailsTab() {
	const [subcontractors, setSubcontractors] = useState<SubcontractorData[]>([]);
	const [loading, setLoading] = useState(true);
	const [stats, setStats] = useState({
		totalSubs: 0,
		approvedCount: 0,
		premiumCount: 0,
		avgWinRate: 0,
		expiredInsurance: 0,
	});

	useEffect(() => {
		fetchSubcontractorDetails();
	}, []);

	const fetchSubcontractorDetails = async () => {
		try {
			// Fetch all subcontractor profiles with details
			const { data: subsData, error: subsError } = await supabase
				.from("subcontractor_profiles")
				.select(`
          *,
          profile:profiles!subcontractor_profiles_profile_id_fkey (
            id,
            full_name,
            email,
            phone,
            company_name
          )
        `)
				.eq("application_status", "approved")
				.order("created_at", { ascending: false });

			if (subsError) throw subsError;

			// Get profile IDs for subscription lookup
			const profileIds = subsData?.map((s) => s.profile_id) || [];

			// Fetch subscriptions
			const { data: subscriptionsData } = await supabase
				.from("subscriptions")
				.select("profile_id, plan_type, status, current_period_end")
				.in("profile_id", profileIds)
				.eq("status", "active");

			// Fetch bids for each subcontractor
			const { data: bidsData } = await supabase
				.from("bids")
				.select("subcontractor_id, status, job_id")
				.in("subcontractor_id", profileIds);

			// Fetch reviews for each subcontractor
			const { data: reviewsData } = await supabase
				.from("reviews")
				.select("reviewee_id, rating")
				.in("reviewee_id", profileIds);

			// Fetch completed jobs
			const acceptedBidJobIds =
				bidsData?.filter((b) => b.status === "accepted").map((b) => b.job_id) ||
				[];
			const { data: completedJobsData } = await supabase
				.from("jobs")
				.select("id")
				.in("id", acceptedBidJobIds)
				.eq("status", "completed");

			const completedJobIds = new Set(
				completedJobsData?.map((j) => j.id) || [],
			);
			const now = new Date();

			// Process subcontractors
			const processedSubs: SubcontractorData[] = (subsData || []).map((sub) => {
				const profile = sub.profile as any;

				// Subscription
				const subscription = subscriptionsData?.find(
					(s) =>
						s.profile_id === sub.profile_id &&
						new Date(s.current_period_end) > now,
				);

				// Bids
				const subBids =
					bidsData?.filter((b) => b.subcontractor_id === sub.profile_id) || [];
				const totalBids = subBids.length;
				const acceptedBids = subBids.filter(
					(b) => b.status === "accepted",
				).length;
				const winRate = totalBids > 0 ? (acceptedBids / totalBids) * 100 : 0;

				// Completed jobs
				const jobsCompleted = subBids.filter(
					(b) => b.status === "accepted" && completedJobIds.has(b.job_id),
				).length;

				// Reviews
				const subReviews =
					reviewsData?.filter((r) => r.reviewee_id === sub.profile_id) || [];
				const avgRating =
					subReviews.length > 0
						? subReviews.reduce((sum, r) => sum + r.rating, 0) /
							subReviews.length
						: 0;

				return {
					id: sub.id,
					profile_id: sub.profile_id,
					full_name: profile?.full_name || "Unknown",
					email: profile?.email || "Unknown",
					company_name: profile?.company_name,
					phone: profile?.phone,
					trades: sub.trades || [],
					years_experience: sub.years_experience,
					insurance_provider: sub.insurance_provider,
					insurance_expiry: sub.insurance_expiry,
					license_number: sub.license_number,
					application_status: sub.application_status,
					created_at: sub.created_at,
					has_premium: subscription?.plan_type === "premium",
					subscription_status: subscription?.status || null,
					total_bids: totalBids,
					accepted_bids: acceptedBids,
					win_rate: winRate,
					avg_rating: avgRating,
					total_reviews: subReviews.length,
					jobs_completed: jobsCompleted,
				};
			});

			setSubcontractors(processedSubs);

			// Calculate stats
			const premiumCount = processedSubs.filter((s) => s.has_premium).length;
			const avgWinRate =
				processedSubs.length > 0
					? processedSubs.reduce((sum, s) => sum + s.win_rate, 0) /
						processedSubs.length
					: 0;
			const expiredInsurance = processedSubs.filter(
				(s) => s.insurance_expiry && new Date(s.insurance_expiry) < now,
			).length;

			setStats({
				totalSubs: processedSubs.length,
				approvedCount: processedSubs.filter(
					(s) => s.application_status === "approved",
				).length,
				premiumCount,
				avgWinRate,
				expiredInsurance,
			});
		} catch (error) {
			logger.error("Error fetching subcontractor details:", error);
		} finally {
			setLoading(false);
		}
	};

	const getInsuranceStatus = (expiry: string | null) => {
		if (!expiry)
			return { status: "Not Set", color: "text-muted-foreground", icon: null };
		const expiryDate = new Date(expiry);
		const now = new Date();
		const thirtyDaysFromNow = new Date(
			now.getTime() + 30 * 24 * 60 * 60 * 1000,
		);

		if (expiryDate < now) {
			return {
				status: "Expired",
				color: "text-destructive",
				icon: <AlertTriangle className="h-4 w-4" />,
			};
		}
		if (expiryDate < thirtyDaysFromNow) {
			return {
				status: "Expiring Soon",
				color: "text-amber-600",
				icon: <AlertTriangle className="h-4 w-4" />,
			};
		}
		return {
			status: "Valid",
			color: "text-green-600",
			icon: <CheckCircle className="h-4 w-4" />,
		};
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
							Approved Subs
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl">{stats.approvedCount}</div>
					</CardContent>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Premium Subs
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl text-amber-500">
							{stats.premiumCount}
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Avg Win Rate
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl">
							{stats.avgWinRate.toFixed(1)}%
						</div>
					</CardContent>
				</Card>
				<Card
					className={stats.expiredInsurance > 0 ? "border-destructive" : ""}
				>
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Expired Insurance
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div
							className={`font-bold text-2xl ${stats.expiredInsurance > 0 ? "text-destructive" : ""}`}
						>
							{stats.expiredInsurance}
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="font-medium text-muted-foreground text-sm">
							Sub Revenue
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="font-bold text-2xl text-primary">
							${(stats.premiumCount * 29).toLocaleString()}/mo
						</div>
					</CardContent>
				</Card>
			</div>

			{/* Subcontractors Table */}
			<Card>
				<CardHeader>
					<CardTitle>Approved Subcontractors</CardTitle>
				</CardHeader>
				<CardContent>
					{subcontractors.length === 0 ? (
						<div className="py-8 text-center text-muted-foreground">
							No approved subcontractors found
						</div>
					) : (
						<>
							{/* Accordion view for small screens */}
							<div className="min-w-0 md:hidden">
								<Accordion type="single" collapsible className="w-full rounded-md border">
									{subcontractors.map((sub) => {
										const insuranceStatus = getInsuranceStatus(sub.insurance_expiry);
										return (
											<AccordionItem key={sub.id} value={sub.id}>
												<AccordionTrigger className="min-w-0 px-4">
													<div className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left">
														<SubcontractorProfileLink
															profileId={sub.profile_id}
															displayName={sub.full_name}
															companyName={sub.company_name}
															className="truncate font-medium"
														/>
														<span className="text-muted-foreground text-xs">
															{sub.company_name || sub.email}
														</span>
													</div>
												</AccordionTrigger>
												<AccordionContent className="px-4 pb-4">
													<div className="space-y-2 text-sm">
														<div>
															<span className="text-muted-foreground">Trades:</span>{" "}
															<div className="mt-1 flex flex-wrap gap-1">
																{sub.trades.slice(0, 2).map((trade) => (
																	<Badge
																		key={trade}
																		variant="outline"
																		className="text-xs capitalize"
																	>
																		{trade.replace("_", " ")}
																	</Badge>
																))}
																{sub.trades.length > 2 && (
																	<Badge variant="secondary" className="text-xs">
																		+{sub.trades.length - 2}
																	</Badge>
																)}
															</div>
														</div>
														<div>
															<span className="text-muted-foreground">Experience:</span>{" "}
															{sub.years_experience ? `${sub.years_experience} yrs` : "—"}
														</div>
														<div>
															<span className="text-muted-foreground">Bids (Won):</span>{" "}
															{sub.total_bids} ({sub.accepted_bids})
														</div>
														<div>
															<span className="text-muted-foreground">Win rate:</span>{" "}
															<span
																className={
																	sub.win_rate >= 30
																		? "text-green-600"
																		: sub.win_rate >= 15
																			? "text-amber-600"
																			: ""
																}
															>
																{sub.win_rate.toFixed(0)}%
															</span>
														</div>
														<div>
															<span className="text-muted-foreground">Rating:</span>{" "}
															{sub.total_reviews > 0 ? (
																<span className="flex items-center gap-1">
																	<Star className="h-4 w-4 fill-amber-500 text-amber-500" />
																	{sub.avg_rating.toFixed(1)} ({sub.total_reviews})
																</span>
															) : (
																<span className="text-muted-foreground">—</span>
															)}
														</div>
														<div>
															<span className="text-muted-foreground">Jobs done:</span>{" "}
															{sub.jobs_completed}
														</div>
														<div>
															<span className="text-muted-foreground">Insurance:</span>{" "}
															<div
																className={`inline-flex items-center gap-1 ${insuranceStatus.color}`}
															>
																{insuranceStatus.icon}
																<span className="text-xs">{insuranceStatus.status}</span>
															</div>
															{sub.insurance_expiry && (
																<p className="text-muted-foreground text-xs">
																	{format(new Date(sub.insurance_expiry), "dd MMM yy")}
																</p>
															)}
														</div>
														<div>
															<span className="text-muted-foreground">Premium:</span>{" "}
															{sub.has_premium ? (
																<Badge className="bg-amber-500 hover:bg-amber-600">
																	<Crown className="mr-1 h-3 w-3" />
																	Premium
																</Badge>
															) : (
																<Badge variant="secondary">Free</Badge>
															)}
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
									<TableHead>Subcontractor</TableHead>
									<TableHead>Trades</TableHead>
									<TableHead>Experience</TableHead>
									<TableHead>Bids (Won)</TableHead>
									<TableHead>Win Rate</TableHead>
									<TableHead>Rating</TableHead>
									<TableHead>Jobs Done</TableHead>
									<TableHead>Insurance</TableHead>
									<TableHead>Premium</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{subcontractors.map((sub) => {
									const insuranceStatus = getInsuranceStatus(
										sub.insurance_expiry,
									);
									return (
										<TableRow key={sub.id}>
											<TableCell>
												<div>
													<p className="font-medium">
														<SubcontractorProfileLink
															profileId={sub.profile_id}
															displayName={sub.full_name}
															companyName={sub.company_name}
														/>
													</p>
													<p className="text-muted-foreground text-xs">
														{sub.company_name || sub.email}
													</p>
												</div>
											</TableCell>
											<TableCell>
												<div className="flex max-w-[150px] flex-wrap gap-1">
													{sub.trades.slice(0, 2).map((trade) => (
														<Badge
															key={trade}
															variant="outline"
															className="text-xs capitalize"
														>
															{trade.replace("_", " ")}
														</Badge>
													))}
													{sub.trades.length > 2 && (
														<Badge variant="secondary" className="text-xs">
															+{sub.trades.length - 2}
														</Badge>
													)}
												</div>
											</TableCell>
											<TableCell>
												{sub.years_experience
													? `${sub.years_experience} yrs`
													: "-"}
											</TableCell>
											<TableCell>
												{sub.total_bids} ({sub.accepted_bids})
											</TableCell>
											<TableCell>
												<span
													className={
														sub.win_rate >= 30
															? "text-green-600"
															: sub.win_rate >= 15
																? "text-amber-600"
																: ""
													}
												>
													{sub.win_rate.toFixed(0)}%
												</span>
											</TableCell>
											<TableCell>
												{sub.total_reviews > 0 ? (
													<div className="flex items-center gap-1">
														<Star className="h-4 w-4 fill-amber-500 text-amber-500" />
														<span>{sub.avg_rating.toFixed(1)}</span>
														<span className="text-muted-foreground text-xs">
															({sub.total_reviews})
														</span>
													</div>
												) : (
													<span className="text-muted-foreground">-</span>
												)}
											</TableCell>
											<TableCell>{sub.jobs_completed}</TableCell>
											<TableCell>
												<div
													className={`flex items-center gap-1 ${insuranceStatus.color}`}
												>
													{insuranceStatus.icon}
													<span className="text-xs">
														{insuranceStatus.status}
													</span>
												</div>
												{sub.insurance_expiry && (
													<p className="text-muted-foreground text-xs">
														{format(
															new Date(sub.insurance_expiry),
															"dd MMM yy",
														)}
													</p>
												)}
											</TableCell>
											<TableCell>
												{sub.has_premium ? (
													<Badge className="bg-amber-500 hover:bg-amber-600">
														<Crown className="mr-1 h-3 w-3" />
														Premium
													</Badge>
												) : (
													<Badge variant="secondary">Free</Badge>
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

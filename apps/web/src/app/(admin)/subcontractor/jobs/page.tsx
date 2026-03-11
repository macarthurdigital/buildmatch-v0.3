"use client";
import { formatDistanceToNow } from "date-fns";
import {
	Building,
	Calendar,
	CheckCircle,
	Eye,
	Filter,
	Lock,
	Mail,
	MapPin,
	Search,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import SubcontractorSiteVisitsTab from "@/components/site-visits/SubcontractorSiteVisitsTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { fetchProfileRatings } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	AUSTRALIAN_STATES,
	type Job,
	TRADE_TYPE_LABELS,
	type TradeType,
} from "@/lib/types";

type JobWithBuilder = Job & {
	is_private?: boolean;
	street_name?: string | null;
	is_invited?: boolean;
	builder?: {
		id: string;
		full_name: string;
		company_name: string | null;
	};
};

interface SiteVisitInfo {
	job_id: string;
	status: string;
}

interface BidInfo {
	job_id: string;
	status: string;
}

export default function SubcontractorJobsPage() {
	const { profile } = useAuth();
	const router = useRouter();
	const [jobs, setJobs] = useState<JobWithBuilder[]>([]);
	const [builderRatings, setBuilderRatings] = useState<
		Map<string, { avgRating: number; totalReviews: number }>
	>(new Map());
	const [siteVisits, setSiteVisits] = useState<Map<string, SiteVisitInfo>>(
		new Map(),
	);
	const [myBids, setMyBids] = useState<Map<string, BidInfo>>(new Map());
	const [loading, setLoading] = useState(true);
	const [searchTerm, setSearchTerm] = useState("");
	const [tradeFilter, setTradeFilter] = useState<string>("all");
	const [stateFilter, setStateFilter] = useState<string>("all");

	useEffect(() => {
		if (profile) {
			fetchJobs();
		}
	}, [profile, tradeFilter, stateFilter]);

	useEffect(() => {
		if (profile?.id) {
			fetchSiteVisits();
			fetchMyBids();
		}
	}, [profile?.id]);

	const fetchSiteVisits = async () => {
		if (!profile?.id) return;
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
			data.forEach((visit: { job_id: string; status: string }) => {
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
	};

	const fetchMyBids = async () => {
		if (!profile?.id) return;
		const { data } = await supabase
			.from("bids")
			.select("job_id, status")
			.eq("subcontractor_id", profile.id)
			.neq("status", "withdrawn");

		if (data) {
			const bidsMap = new Map<string, BidInfo>();
			data.forEach((bid: { job_id: string; status: string }) => {
				bidsMap.set(bid.job_id, { job_id: bid.job_id, status: bid.status });
			});
			setMyBids(bidsMap);
		}
	};

	const fetchJobs = async () => {
		if (!profile) return;

		setLoading(true);
		try {
			let query = supabase
				.from("jobs")
				.select(
					"*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name)",
				)
				.eq("status", "open")
				.eq("is_private", false)
				.order("created_at", { ascending: false });

			if (tradeFilter !== "all") {
				query = query.eq("trade_type", tradeFilter as TradeType);
			}
			if (stateFilter !== "all") {
				query = query.eq("state", stateFilter);
			}

			const { data: publicJobs } = await query;

			const { data: myInvites } = await supabase
				.from("job_invites")
				.select("job_id")
				.eq("subcontractor_id", profile.id);

			const invitedJobIds = new Set(myInvites?.map((i) => i.job_id) || []);

			let privateJobs: JobWithBuilder[] = [];
			if (invitedJobIds.size > 0) {
				let privateQuery = supabase
					.from("jobs")
					.select(
						"*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name)",
					)
					.eq("status", "open")
					.eq("is_private", true)
					.in("id", Array.from(invitedJobIds))
					.order("created_at", { ascending: false });

				if (tradeFilter !== "all") {
					privateQuery = privateQuery.eq(
						"trade_type",
						tradeFilter as TradeType,
					);
				}
				if (stateFilter !== "all") {
					privateQuery = privateQuery.eq("state", stateFilter);
				}

				const { data } = await privateQuery;
				privateJobs = (data || []) as JobWithBuilder[];
			}

			const allJobs = [...(publicJobs || []), ...privateJobs]
				.map((job) => ({
					...job,
					is_invited: invitedJobIds.has(job.id),
				}))
				.sort((a, b) => {
					if (a.is_invited && !b.is_invited) return -1;
					if (!a.is_invited && b.is_invited) return 1;
					return (
						new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
					);
				});

			setJobs(allJobs as JobWithBuilder[]);

			const builderIds = [...new Set(allJobs.map((j) => j.builder_id))];
			const ratings = await fetchProfileRatings(builderIds);
			setBuilderRatings(ratings);
		} catch (error) {
			logger.error("Error fetching jobs:", error);
		} finally {
			setLoading(false);
		}
	};

	const filteredJobs = jobs.filter(
		(job) =>
			job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
			job.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
			job.location.toLowerCase().includes(searchTerm.toLowerCase()),
	);

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Browse Jobs</h1>
				<p className="text-muted-foreground">
					Find work that matches your trade
				</p>
			</div>

			<Tabs defaultValue="available" className="space-y-6">
				<TabsList>
					<TabsTrigger value="available">Available Jobs</TabsTrigger>
					<TabsTrigger value="site-visits">Site Visits</TabsTrigger>
				</TabsList>

				<TabsContent value="available" className="space-y-6">
					<Card>
						<CardContent className="pt-6">
							<div className="flex flex-col gap-4 md:flex-row">
								<div className="relative flex-1">
									<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
									<Input
										placeholder="Search jobs..."
										value={searchTerm}
										onChange={(e) => setSearchTerm(e.target.value)}
										className="pl-10"
									/>
								</div>
								<Select value={tradeFilter} onValueChange={setTradeFilter}>
									<SelectTrigger className="w-full md:w-48">
										<Filter className="mr-2 h-4 w-4" />
										<SelectValue placeholder="Trade Type" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">All Trades</SelectItem>
										{Object.entries(TRADE_TYPE_LABELS).map(([value, label]) => (
											<SelectItem key={value} value={value}>
												{label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<Select value={stateFilter} onValueChange={setStateFilter}>
									<SelectTrigger className="w-full md:w-36">
										<MapPin className="mr-2 h-4 w-4" />
										<SelectValue placeholder="State" />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="all">All States</SelectItem>
										{AUSTRALIAN_STATES.map((state) => (
											<SelectItem key={state} value={state}>
												{state}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
						</CardContent>
					</Card>

					{loading ? (
						<div className="grid gap-4">
							{[1, 2, 3, 4].map((i) => (
								<Card key={i}>
									<CardContent className="pt-6">
										<div className="h-24 animate-pulse rounded-lg bg-muted" />
									</CardContent>
								</Card>
							))}
						</div>
					) : filteredJobs.length === 0 ? (
						<Card>
							<CardContent className="pt-6">
								<p className="py-12 text-center text-muted-foreground">
									No jobs found matching your criteria
								</p>
							</CardContent>
						</Card>
					) : (
						<div className="grid gap-4">
							{filteredJobs.map((job) => {
								const siteVisit = siteVisits.get(job.id);
								const myBid = myBids.get(job.id);

								return (
									<Card
										key={job.id}
										className="transition-colors hover:border-primary/50"
									>
										<CardContent className="pt-6">
											<div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
												<div className="flex-1 space-y-2">
													<div className="flex items-start gap-3">
														<div>
															<Link
																href={`/subcontractor/jobs/${job.id}`}
																className="font-semibold text-foreground text-lg transition-colors hover:text-primary"
															>
																{job.title}
															</Link>
															<div className="mt-1 flex flex-wrap items-center gap-2">
																<Badge variant="secondary">
																	{TRADE_TYPE_LABELS[job.trade_type]}
																</Badge>
																{job.is_invited && (
																	<Badge
																		variant="outline"
																		className="border-primary/20 bg-primary/10 text-primary"
																	>
																		<Mail className="mr-1 h-3 w-3" />
																		Invited
																	</Badge>
																)}
																{job.is_private && (
																	<Badge
																		variant="outline"
																		className="border-purple-500/20 bg-purple-500/10 text-purple-600"
																	>
																		<Lock className="mr-1 h-3 w-3" />
																		Invite Only
																	</Badge>
																)}
																{myBid && (
																	<Badge
																		variant="outline"
																		className={
																			myBid.status === "accepted"
																				? "border-green-500/20 bg-green-500/10 text-green-600"
																				: myBid.status === "rejected"
																					? "border-destructive/20 bg-destructive/10 text-destructive"
																					: "border-accent/20 bg-accent/10 text-accent"
																		}
																	>
																		<CheckCircle className="mr-1 h-3 w-3" />
																		Bid{" "}
																		{myBid.status.charAt(0).toUpperCase() +
																			myBid.status.slice(1)}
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
																<span className="text-muted-foreground text-sm">
																	Posted{" "}
																	{formatDistanceToNow(
																		new Date(job.created_at),
																		{ addSuffix: true },
																	)}
																</span>
															</div>
														</div>
													</div>
													<p className="line-clamp-2 text-muted-foreground">
														{job.description}
													</p>
													<div className="flex flex-wrap gap-4 text-muted-foreground text-sm">
														{job.builder && (
															<span className="flex items-center gap-1">
																<Building className="h-4 w-4" />
																<button
																	type="button"
																	onClick={() =>
																		router.push(
																			`/subcontractor/builder/${job.builder_id}`,
																		)
																	}
																	className="inline-flex cursor-pointer items-center gap-2"
																>
																	<span className="hover:underline">
																		{job.builder.full_name}
																	</span>
																	<ProfileRatingBadge
																		avgRating={
																			builderRatings.get(job.builder_id)
																				?.avgRating || 0
																		}
																		totalReviews={
																			builderRatings.get(job.builder_id)
																				?.totalReviews || 0
																		}
																		size="sm"
																		showCount={false}
																		profileId={job.builder_id}
																		profileName={
																			job.builder.company_name ||
																			job.builder.full_name
																		}
																	/>
																</button>
															</span>
														)}
														<span className="flex items-center gap-1">
															<MapPin className="h-4 w-4" />
															{[job.street_name, job.suburb, job.state]
																.filter(Boolean)
																.join(", ") || job.location}
														</span>
														{job.start_date && (
															<span className="flex items-center gap-1">
																<Calendar className="h-4 w-4" />
																Starts{" "}
																{new Date(job.start_date).toLocaleDateString()}
															</span>
														)}
													</div>
												</div>
												<div className="flex gap-2 md:flex-col">
													<Button asChild>
														<Link href={`/subcontractor/jobs/${job.id}`}>
															View & Bid
														</Link>
													</Button>
												</div>
											</div>
										</CardContent>
									</Card>
								);
							})}
						</div>
					)}
				</TabsContent>

				<TabsContent value="site-visits">
					<SubcontractorSiteVisitsTab />
				</TabsContent>
			</Tabs>
		</div>
	);
}

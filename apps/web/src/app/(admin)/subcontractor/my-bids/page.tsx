"use client";
import { format } from "date-fns";
import { Calendar, ClipboardList, Clock, DollarSign, Eye, MapPin } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import PortalLayout from "@/components/portal/PortalLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	PayoutSummary,
	type PayoutSummaryBreakdownItem,
} from "@/components/ui/payout-summary";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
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

interface SiteVisitInfo {
	job_id: string;
	status: string;
}

interface BidWithJob extends Bid {
	job: Job & { builder_id: string };
	is_gst_inclusive?: boolean;
}

export default function MyBids() {
	const { profile } = useAuth();
	const [bids, setBids] = useState<BidWithJob[]>([]);
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [completedJobCountsByBuilder, setCompletedJobCountsByBuilder] =
		useState<Record<string, number>>({});
	const [siteVisits, setSiteVisits] = useState<Map<string, SiteVisitInfo>>(
		new Map(),
	);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (profile?.id) {
			fetchBids();
			fetchGstStatus();
			fetchCompletedBuilders();
			fetchSiteVisits();
		}
	}, [profile?.id]);

	const fetchGstStatus = async () => {
		if (!profile?.id) return;
		const { data } = await supabase
			.from("subcontractor_profiles")
			.select("is_gst_registered")
			.eq("profile_id", profile.id)
			.maybeSingle();
		if (data) {
			setIsGstRegistered((data as any).is_gst_registered || false);
		}
	};

	const fetchCompletedBuilders = async () => {
		if (!profile?.id) return;
		// Count completed jobs with each builder (repeat tier at 3+)
		const { data } = await supabase
			.from("bids")
			.select("job:jobs!inner(builder_id, status)")
			.eq("subcontractor_id", profile.id)
			.eq("status", "accepted");

		if (data) {
			const counts: Record<string, number> = {};
			data.forEach((bid: any) => {
				if (bid.job?.status === "completed") {
					const builderId = bid.job.builder_id;
					counts[builderId] = (counts[builderId] || 0) + 1;
				}
			});
			setCompletedJobCountsByBuilder(counts);
		}
	};

	const fetchSiteVisits = async () => {
		if (!profile?.id) return;
		const { data } = await supabase
			.from("site_visit_requests")
			.select("job_id, status")
			.eq("subcontractor_id", profile.id);

		if (data) {
			const visitsMap = new Map<string, SiteVisitInfo>();
			data.forEach((visit: any) => {
				visitsMap.set(visit.job_id, {
					job_id: visit.job_id,
					status: visit.status,
				});
			});
			setSiteVisits(visitsMap);
		}
	};

	const fetchBids = async () => {
		if (!profile?.id) return;

		const { data, error } = await supabase
			.from("bids")
			.select(`
        *,
        job:jobs(*)
      `)
			.eq("subcontractor_id", profile.id)
			.order("created_at", { ascending: false });

		if (!error && data) {
			setBids(data as BidWithJob[]);
		}
		setLoading(false);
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

	const getCommissionBreakdown = (bid: BidWithJob) => {
		const isGstInclusive = (bid as any).is_gst_inclusive ?? true;
		const gstBreakdown = calculateGST(
			bid.amount,
			isGstInclusive,
			isGstRegistered,
		);

		const completedJobsWithBuilder =
			completedJobCountsByBuilder[bid.job?.builder_id] || 0;
		const rule = getCommissionRate({
			amountExGst: gstBreakdown.exGst,
			completedJobsWithBuilder,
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
			commissionReason: rule.reason as
				| "large_job"
				| "repeat_3_plus"
				| "standard",
		};
	};

	return (
		<PortalLayout type="subcontractor">
			<div className="space-y-6">
				<PageHeader
					title="My Bids"
					description="Track the status of all your submitted bids"
				/>

				{loading ? (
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
				) : bids.length === 0 ? (
					<Card>
						<CardContent className="p-12 text-center">
							<ClipboardList className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
							<p className="mb-4 text-muted-foreground">
								You haven't submitted any bids yet
							</p>
							<Button asChild>
								<Link href={"/subcontractor/jobs" as any}>
									Browse Available Jobs
								</Link>
							</Button>
						</CardContent>
					</Card>
				) : (
					<div className="grid gap-4">
						{bids.map((bid) => {
							const breakdown =
								bid.status === "accepted" ? getCommissionBreakdown(bid) : null;
							const siteVisit = bid.job_id ? siteVisits.get(bid.job_id) : null;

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
											<Badge className={getStatusColor(bid.status)}>
												{bid.status.charAt(0).toUpperCase() +
													bid.status.slice(1)}
											</Badge>
										</div>
									</CardHeader>
									<CardContent>
										<div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
											<div className="flex items-center gap-2 text-sm">
												<DollarSign className="h-4 w-4 text-muted-foreground" />
												<span className="font-medium text-foreground">
													${bid.amount.toLocaleString()}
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

										{/* Payout summary for accepted bids (3 numbers + expandable breakdown) */}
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
														value: `${Math.round(breakdown.commissionRate * 100)}%`,
														hint:
															breakdown.commissionReason === "large_job"
																? "Reduced rate for high-value jobs"
																: breakdown.commissionReason === "repeat_3_plus"
																	? "Reduced rate for repeat builders"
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
													{ label: "You get paid (net)", value: youGetPaidNet },
												];

												return (
													<div className="mb-4">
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
			</div>
		</PortalLayout>
	);
}

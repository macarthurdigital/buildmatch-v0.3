"use client";

import { format } from "date-fns";
import {
	Calendar,
	ClipboardList,
	Clock,
	DollarSign,
	Eye,
	MapPin,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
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
import { useAuth } from "@/hooks/useAuth";
import {
	type BidWithJob,
	useSubcontractorBids,
} from "@/hooks/useSubcontractorBids";
import { getCommissionRate } from "@/lib/commission";
import {
	calculateCommissionWithGST,
	calculateGST,
} from "@/lib/gst";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";
import { getBidTotalAmount } from "@/lib/bid-utils";

function getStatusColor(status: string) {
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
}

export function MyBidsTab() {
	const { profile } = useAuth();
	const {
		bids,
		loading,
		isGstRegistered,
		completedJobCountsByBuilder,
		siteVisits,
	} = useSubcontractorBids(profile?.id);

	const [bidStatusFilter, setBidStatusFilter] = useState<string>("all");

	const filteredBids = bids.filter((bid) => {
		if (bidStatusFilter === "all") return true;
		return bid.status === bidStatusFilter;
	});

	function getCommissionBreakdown(bid: BidWithJob) {
		const isGstInclusive = (bid as BidWithJob & { is_gst_inclusive?: boolean }).is_gst_inclusive ?? true;
		const totalAmount = getBidTotalAmount(bid);
		const gstBreakdown = calculateGST(
			totalAmount,
			isGstInclusive,
			isGstRegistered,
		);
		const completedJobsWithBuilder =
			completedJobCountsByBuilder[bid.job?.builder_id] || 0;
		const rule = getCommissionRate({
			amountExGst: gstBreakdown.exGst,
			completedJobsWithBuilder,
		});
		const commission = calculateCommissionWithGST(
			gstBreakdown.exGst,
			rule.finalRate,
		);
		return {
			bidAmount: totalAmount,
			exGst: gstBreakdown.exGst,
			gstAmount: gstBreakdown.gstAmount,
			incGst: gstBreakdown.incGst,
			commissionRate: rule.finalRate,
			commissionExGst: commission.commissionExGst,
			commissionGst: commission.commissionGst,
			commissionTotal: commission.commissionIncGst,
			netPayout: commission.netToSubcontractor,
			commissionReason: rule.reason,
		};
	}

	if (loading) {
		return (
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
		);
	}

	if (bids.length === 0) {
		return (
			<Card>
				<CardContent className="p-12 text-center">
					<ClipboardList className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<p className="mb-4 text-muted-foreground">
						You haven&apos;t submitted any bids yet
					</p>
					<Button asChild>
						<Link href="/subcontractor/jobs">Browse Available Jobs</Link>
					</Button>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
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

			{filteredBids.length === 0 ? (
				<Card>
					<CardContent className="p-12 text-center">
						<p className="text-muted-foreground">
							No bids match this filter
						</p>
					</CardContent>
				</Card>
			) : (
				<div className="grid gap-4">
					{filteredBids.map((bid) => {
						const breakdown =
							bid.status === "accepted" ? getCommissionBreakdown(bid) : null;
						const siteVisit = bid.job_id
							? siteVisits.get(bid.job_id)
							: null;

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
											{bid.status === "rejected"
												? "Unsuccessful"
												: bid.status.charAt(0).toUpperCase() +
													bid.status.slice(1)}
										</Badge>
									</div>
								</CardHeader>
								<CardContent>
									<div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
										<div className="flex items-center gap-2 text-sm">
											<DollarSign className="h-4 w-4 text-muted-foreground" />
											<span className="font-medium text-foreground">
												${getBidTotalAmount(bid).toLocaleString()}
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
												Math.round((breakdown.incGst - feeIncGst) * 100) / 100;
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
												{
													label: "You get paid (net)",
													value: youGetPaidNet,
												},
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
											&quot;{bid.message}&quot;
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
	);
}

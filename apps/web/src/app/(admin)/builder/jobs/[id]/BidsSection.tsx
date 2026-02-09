import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { BidCard } from "./BidCard";
import type { Job } from "@/lib/types";
import type { BidWithSubcontractor } from "./types";

interface BidsSectionProps {
	job: Job;
	bids: BidWithSubcontractor[];
	pendingBids: BidWithSubcontractor[];
	acceptedBid: BidWithSubcontractor | undefined;
	subcontractorRatings: Map<string, { avgRating: number; totalReviews: number }>;
	jobId: string;
	onAccept: (bid: BidWithSubcontractor) => void;
	onReject: (bidId: string) => void;
	compareDialogOpen: boolean;
	setCompareDialogOpen: (open: boolean) => void;
}

export function BidsSection({
	job,
	bids,
	pendingBids,
	acceptedBid,
	subcontractorRatings,
	jobId,
	onAccept,
	onReject,
	compareDialogOpen,
	setCompareDialogOpen,
}: BidsSectionProps) {
	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle className="text-lg">Bids ({bids.length})</CardTitle>
			</CardHeader>
			<CardContent>
				{bids.length === 0 ? (
					<p className="py-8 text-center text-muted-foreground">
						No bids received yet
					</p>
				) : (
					<div className="space-y-4">
						{acceptedBid && (
							<div className="rounded-lg border-2 border-primary bg-primary/5 p-4">
								<div className="mb-3 flex items-center justify-between">
									<div className="flex items-center gap-2">
										<Check className="h-5 w-5 text-primary" />
										<span className="font-semibold text-primary">
											Accepted Bid
										</span>
									</div>
								</div>
								<BidCard
									bid={acceptedBid}
									jobId={jobId}
									isAccepted
									rating={subcontractorRatings.get(
										acceptedBid.subcontractor_id,
									)}
								/>
							</div>
						)}

						{pendingBids.length > 0 && (
							<div className="space-y-3">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<h4 className="font-medium text-muted-foreground">
										Pending Bids
									</h4>
									{pendingBids.length >= 2 && (
										<Button
											variant="outline"
											size="sm"
											onClick={() => setCompareDialogOpen(true)}
										>
											Compare Bids
										</Button>
									)}
								</div>
								{pendingBids.map((bid) => (
									<BidCard
										key={bid.id}
										bid={bid}
										jobId={jobId}
										onAccept={onAccept}
										onReject={() => onReject(bid.id)}
										showActions={job.status === "open"}
										rating={subcontractorRatings.get(bid.subcontractor_id)}
									/>
								))}
							</div>
						)}

						{bids.filter((b) => b.status === "rejected").length > 0 && (
							<div className="space-y-3">
								<h4 className="font-medium text-muted-foreground">
									Rejected Bids
								</h4>
								{bids
									.filter((b) => b.status === "rejected")
									.map((bid) => (
										<BidCard
											key={bid.id}
											bid={bid}
											jobId={jobId}
											isRejected
											rating={subcontractorRatings.get(bid.subcontractor_id)}
										/>
									))}
							</div>
						)}

						{bids.filter((b) => b.status === "withdrawn").length > 0 && (
							<div className="space-y-3">
								<h4 className="font-medium text-muted-foreground">
									Withdrawn Bids
								</h4>
								{bids
									.filter((b) => b.status === "withdrawn")
									.map((bid) => (
										<BidCard
											key={bid.id}
											bid={bid}
											jobId={jobId}
											isWithdrawn
											rating={subcontractorRatings.get(bid.subcontractor_id)}
										/>
									))}
							</div>
						)}
					</div>
				)}
			</CardContent>
		</Card>
	);
}

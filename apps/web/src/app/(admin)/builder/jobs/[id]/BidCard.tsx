"use client";
import { formatDistanceToNow } from "date-fns";
import { CheckCircle, Clock, MessageSquare, Star, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
	GSTBreakdownDisplay,
	GSTRegistrationBadge,
} from "@/components/gst-breakdown";
import ProposedMilestonesList from "@/components/milestones/ProposedMilestonesList";
import SubcontractorProfileDialog from "@/components/profile/SubcontractorProfileDialog";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { calculateGST, formatCurrency } from "@/lib/gst";
import { useStartConversation } from "@/hooks/useChat";
import type { BidWithSubcontractor } from "./types";

interface BidCardProps {
	bid: BidWithSubcontractor;
	jobId?: string;
	onAccept?: (bid: BidWithSubcontractor) => void;
	onReject?: () => void;
	showActions?: boolean;
	isAccepted?: boolean;
	isRejected?: boolean;
	isWithdrawn?: boolean;
	rating?: { avgRating: number; totalReviews: number };
}

export function BidCard({
	bid,
	jobId,
	onAccept,
	onReject,
	showActions = false,
	isAccepted = false,
	isRejected = false,
	isWithdrawn = false,
	rating,
}: BidCardProps) {
	const router = useRouter();
	const { startConversation } = useStartConversation();
	const subProfile = bid.subcontractor.subcontractor_profile?.[0];
	const [expanded, setExpanded] = useState(false);

	const handleMessage = async () => {
		const conversationId = await startConversation(bid.subcontractor_id, jobId);
		if (conversationId) {
			router.push(
				`/builder/messages?conversation=${conversationId}` as Parameters<
					typeof router.push
				>[0],
			);
		}
	};

	return (
		<Card
			className={`border-border p-3 transition-all sm:p-4 ${isRejected || isWithdrawn ? "opacity-60" : ""} ${isAccepted ? "bg-accent/5 ring-2 ring-accent/50" : ""}`}
		>
			{isWithdrawn && (
				<Badge variant="outline" className="mb-2 text-muted-foreground text-xs">
					Withdrawn
				</Badge>
			)}

			{/* Compact Header - Always Visible */}
			<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div className="min-w-0 flex-1">
					{/* Name Row with Rating */}
					<div className="mb-1 flex flex-wrap items-center gap-1.5 sm:gap-2">
						<SubcontractorProfileDialog
							profileId={bid.subcontractor_id}
							profileName={bid.subcontractor.full_name}
							companyName={bid.subcontractor.company_name}
							trigger={
								<button className="max-w-[180px] truncate text-left font-medium text-foreground text-sm transition-colors hover:text-primary hover:underline sm:max-w-none sm:text-base">
									{bid.subcontractor.full_name}
								</button>
							}
						/>
						<div className="flex items-center gap-1 text-amber-500">
							<Star className="h-3 w-3 fill-current" />
							<span className="text-xs">
								{rating?.avgRating?.toFixed(1) || "—"}
							</span>
						</div>
						{rating && rating.totalReviews > 0 && (
							<span className="text-muted-foreground text-xs">
								({rating.totalReviews})
							</span>
						)}
						{(!rating || rating.totalReviews === 0) && (
							<Badge variant="secondary" className="px-1.5 py-0 text-xs">
								New
							</Badge>
						)}
						{isAccepted && (
							<Badge className="border-accent/20 bg-accent/10 text-accent text-xs">
								Accepted
							</Badge>
						)}
					</div>

					{/* Company Name */}
					{bid.subcontractor.company_name && (
						<p className="mb-2 truncate text-muted-foreground text-xs sm:text-sm">
							{bid.subcontractor.company_name}
						</p>
					)}

					{/* Price & Days - Compact Row */}
					<div className="flex items-center gap-3 text-xs sm:gap-4 sm:text-sm">
						{subProfile?.is_gst_registered ? (
							<span className="font-semibold text-foreground">
								{formatCurrency(
									calculateGST(bid.amount, bid.is_gst_inclusive ?? true, true)
										.incGst,
								)}
								<span className="ml-1 font-normal text-muted-foreground">
									(inc GST)
								</span>
							</span>
						) : (
							<span className="font-semibold text-foreground">
								{formatCurrency(bid.amount)}
							</span>
						)}
						{bid.estimated_days && (
							<span className="flex items-center gap-1 text-muted-foreground">
								<Clock className="h-3 w-3" />
								{bid.estimated_days} days
							</span>
						)}
					</div>
				</div>

				{/* Action Buttons */}
				<div className="flex gap-2 sm:ml-4">
					<Button
						size="sm"
						variant="outline"
						className="h-8 flex-1 text-xs sm:flex-none"
						onClick={() => setExpanded(!expanded)}
					>
						{expanded ? "Hide" : "View"}
					</Button>
					{showActions && (
						<button
							type="button"
							className="inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 font-medium text-white text-xs transition-colors hover:bg-emerald-700 sm:flex-none"
							onClick={(e) => {
								e.preventDefault();
								e.stopPropagation();
								onAccept?.(bid);
							}}
						>
							<CheckCircle className="mr-1 h-3 w-3" />
							Accept
						</button>
					)}
				</div>
			</div>

			{/* Expanded Details */}
			{expanded && (
				<div className="mt-3 space-y-3 border-border border-t pt-3">
					{/* Message */}
					{bid.message && (
						<p className="text-muted-foreground text-sm">{bid.message}</p>
					)}

					{/* GST Details */}
					{subProfile?.is_gst_registered && (
						<div className="flex items-center gap-2">
							<GSTBreakdownDisplay
								breakdown={calculateGST(
									bid.amount,
									bid.is_gst_inclusive ?? true,
									true,
								)}
								compact
							/>
							<GSTRegistrationBadge isRegistered={true} showTooltip={false} />
						</div>
					)}

					{/* Proposed Milestones - Fixed Price */}
					{bid.pricing_type !== "hourly" &&
						bid.bid_milestones &&
						bid.bid_milestones.length > 0 && (
							<div className="border-border/50 border-t pt-2">
								<ProposedMilestonesList
									milestones={bid.bid_milestones}
									totalAmount={bid.amount}
								/>
							</div>
						)}

					{/* Hourly Rate Info */}
					{bid.pricing_type === "hourly" && bid.hourly_rate && (
						<div className="space-y-1 rounded-lg bg-secondary/50 p-3 text-sm">
							<div className="flex items-center gap-2">
								<Clock className="h-4 w-4 text-muted-foreground" />
								<span className="font-medium">${bid.hourly_rate}/hr</span>
								{(bid as any).estimated_workers &&
									(bid as any).estimated_workers > 1 && (
										<span className="text-muted-foreground">
											× {(bid as any).estimated_workers} workers
										</span>
									)}
							</div>
							{bid.estimated_hours && (
								<div className="text-muted-foreground text-xs">
									Est. {bid.estimated_hours} hours
									{(bid as any).estimated_workers > 1
										? ` × ${(bid as any).estimated_workers} workers = ${bid.estimated_hours * ((bid as any).estimated_workers || 1)} total worker-hours`
										: ""}
								</div>
							)}
							<div className="border-border/50 border-t pt-1 font-medium text-xs">
								Estimate: $
								{(
									bid.hourly_rate *
									(bid.estimated_hours || 0) *
									((bid as any).estimated_workers || 1)
								).toLocaleString()}
							</div>
						</div>
					)}

					{/* Experience Badges */}
					{subProfile && (
						<div className="flex flex-wrap gap-2 text-xs">
							{subProfile.years_experience && (
								<Badge variant="outline">
									{subProfile.years_experience} yrs exp
								</Badge>
							)}
						</div>
					)}

					{/* Action Row */}
					<div className="flex items-center justify-between pt-2">
						<span className="text-muted-foreground text-xs">
							{formatDistanceToNow(new Date(bid.created_at), {
								addSuffix: true,
							})}
						</span>
						<div className="flex gap-2">
							<Button
								size="sm"
								variant="outline"
								className="h-8 text-xs"
								onClick={handleMessage}
							>
								<MessageSquare className="mr-1 h-3 w-3" /> Message
							</Button>
							{showActions && (
								<AlertDialog>
									<AlertDialogTrigger asChild>
										<Button
											size="sm"
											className="h-8 bg-red-600 text-white text-xs hover:bg-red-700"
										>
											<XCircle className="mr-1 h-3 w-3" /> Reject
										</Button>
									</AlertDialogTrigger>
									<AlertDialogContent>
										<AlertDialogHeader>
											<AlertDialogTitle>Reject this bid?</AlertDialogTitle>
											<AlertDialogDescription>
												Are you sure you want to reject the bid from{" "}
												<strong>{bid.subcontractor.full_name}</strong>? They
												will be notified that their bid was not accepted.
											</AlertDialogDescription>
										</AlertDialogHeader>
										<AlertDialogFooter>
											<AlertDialogCancel>Cancel</AlertDialogCancel>
											<AlertDialogAction
												className="bg-red-600 text-white hover:bg-red-700"
												onClick={onReject}
											>
												Yes, Reject Bid
											</AlertDialogAction>
										</AlertDialogFooter>
									</AlertDialogContent>
								</AlertDialog>
							)}
						</div>
					</div>
				</div>
			)}
		</Card>
	);
}

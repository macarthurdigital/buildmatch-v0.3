"use client";
import { formatDistanceToNow } from "date-fns";
import {
	CheckCircle,
	Clock,
	FileText,
	MessageSquare,
	Star,
	User,
	XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
	GSTBreakdownDisplay,
	GSTRegistrationBadge,
} from "@/components/gst-breakdown";
import ProposedMilestonesList from "@/components/milestones/ProposedMilestonesList";
import { SubcontractorProfileLink } from "@/components/profile/SubcontractorProfileLink";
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
import { ContractPreviewDialog } from "@/components/contracts/ContractPreviewDialog";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { calculateGST, formatCurrency } from "@/lib/gst";
import { getBidTotalAmount } from "@/lib/bid-utils";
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
	const [previewingContract, setPreviewingContract] = useState(false);
	const [contractPreviewOpen, setContractPreviewOpen] = useState(false);
	const [contractPreviewPdfUrl, setContractPreviewPdfUrl] = useState<string | null>(null);

	const closeContractPreview = () => {
		if (contractPreviewPdfUrl?.startsWith("blob:")) {
			URL.revokeObjectURL(contractPreviewPdfUrl);
		}
		setContractPreviewPdfUrl(null);
		setContractPreviewOpen(false);
	};

	const handlePreviewContract = async () => {
		if (!jobId) return;
		setPreviewingContract(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) {
				toast({
					title: "Error",
					description: "Please sign in to preview the contract",
					variant: "destructive",
				});
				return;
			}
			const res = await fetch(`/api/jobs/${jobId}/contract`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify({ bid_id: bid.id, draft: true }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				throw new Error((data as { error?: string }).error || "Failed to preview contract");
			}
			let pdfUrl: string;
			if ((data as { document_url?: string }).document_url) {
				pdfUrl = (data as { document_url: string }).document_url;
			} else if ((data as { pdf_base64?: string }).pdf_base64) {
				const base64 = (data as { pdf_base64: string }).pdf_base64;
				const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
				const blob = new Blob([bytes], { type: "application/pdf" });
				pdfUrl = URL.createObjectURL(blob);
			} else {
				throw new Error("No document returned");
			}
			setContractPreviewPdfUrl(pdfUrl);
			setContractPreviewOpen(true);
		} catch (err: unknown) {
			toast({
				title: "Error",
				description:
					err instanceof Error ? err.message : "Failed to preview contract",
				variant: "destructive",
			});
		} finally {
			setPreviewingContract(false);
		}
	};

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
		<>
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
						<SubcontractorProfileLink
							profileId={bid.subcontractor_id}
							displayName={bid.subcontractor.full_name ?? "Subcontractor"}
							companyName={null}
							className="max-w-[180px] truncate text-left text-sm sm:max-w-none sm:text-base"
						>
							<span className="font-medium">{bid.subcontractor.full_name}</span>
						</SubcontractorProfileLink>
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
							<SubcontractorProfileLink
								profileId={bid.subcontractor_id}
								displayName={bid.subcontractor.company_name}
								className="text-muted-foreground hover:text-primary"
							/>
						</p>
					)}
					<Link
						href={`/builder/subcontractor/${bid.subcontractor_id}` as any}
						className="mb-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
					>
						<User className="h-4 w-4" />
						View full profile
					</Link>

					{/* Price & Days - Compact Row */}
					<div className="flex flex-col gap-0.5">
						<div className="flex items-center gap-3 text-xs sm:gap-4 sm:text-sm">
							{subProfile?.is_gst_registered ? (
								<span className="font-semibold text-foreground">
									{formatCurrency(
										calculateGST(getBidTotalAmount(bid), bid.is_gst_inclusive ?? true, true)
											.incGst,
									)}
									<span className="ml-1 font-normal text-muted-foreground">
										(inc GST)
									</span>
								</span>
							) : (
								<span className="font-semibold text-foreground">
									{formatCurrency(getBidTotalAmount(bid))}
								</span>
							)}
							{bid.estimated_days && (
								<span className="flex items-center gap-1 text-muted-foreground">
									<Clock className="h-3 w-3" />
									{bid.estimated_days} days
								</span>
							)}
						</div>
						{bid.pricing_type === "cost_plus" &&
							bid.margin_percent != null && (
								<p className="text-muted-foreground text-xs">
									Cost + {bid.margin_percent}% margin
								</p>
							)}
						{bid.pricing_type === "schedule_of_rates" &&
							Array.isArray(bid.bid_rate_items) &&
							bid.bid_rate_items.length > 0 && (
								<p className="text-muted-foreground text-xs">
									{bid.bid_rate_items.length} rate item
									{bid.bid_rate_items.length !== 1 ? "s" : ""}, est. total{" "}
									{formatCurrency(bid.amount)}
								</p>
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
						<AlertDialog>
							<AlertDialogTrigger asChild>
								<Button
									size="sm"
									className="h-8 shrink-0 bg-emerald-600 text-xs text-white hover:bg-emerald-700 sm:flex-none"
								>
									<CheckCircle className="mr-1 h-3 w-3" />
									Accept
								</Button>
							</AlertDialogTrigger>
							<AlertDialogContent>
								<AlertDialogHeader>
									<AlertDialogTitle>Accept this bid?</AlertDialogTitle>
									<AlertDialogDescription asChild>
										<div className="space-y-3">
											<p className="text-muted-foreground text-sm">
												You are about to accept the bid from{" "}
												<strong className="text-foreground">
													{bid.subcontractor.full_name}
												</strong>
												. This will notify the subcontractor and begin the
												project setup process.
											</p>
											{(() => {
												const isGstReg =
													subProfile?.is_gst_registered ?? false;
												const gst = calculateGST(
													getBidTotalAmount(bid),
													bid.is_gst_inclusive ?? true,
													isGstReg,
												);
												return (
													<div className="space-y-1 rounded-md border bg-muted/50 p-3">
														{gst.gstApplies ? (
															<>
																<div className="flex justify-between text-sm">
																	<span className="text-muted-foreground">
																		Subtotal (ex. GST)
																	</span>
																	<span className="font-medium text-foreground">
																		{formatCurrency(gst.exGst)}
																	</span>
																</div>
																<div className="flex justify-between text-sm">
																	<span className="text-muted-foreground">
																		GST (10%)
																	</span>
																	<span className="font-medium text-foreground">
																		{formatCurrency(gst.gstAmount)}
																	</span>
																</div>
																<div className="flex justify-between border-t pt-1 text-sm font-semibold">
																	<span>Total (inc. GST)</span>
																	<span>
																		{formatCurrency(gst.incGst)}
																	</span>
																</div>
															</>
														) : (
															<div className="flex justify-between text-sm font-semibold">
																<span>Total</span>
																<span>{formatCurrency(gst.exGst)}</span>
															</div>
														)}
													</div>
												);
											})()}
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="w-full"
												disabled={previewingContract}
												onClick={(e) => {
													e.preventDefault();
													handlePreviewContract();
												}}
											>
												<FileText className="mr-2 h-4 w-4" />
												{previewingContract
													? "Generating preview…"
													: "Preview draft contract"}
											</Button>
											<p className="border-t pt-3 text-muted-foreground text-xs">
												By clicking &quot;Yes, Accept bid&quot;, you confirm that
												you have reviewed the Subcontractor Agreement and agree
												to be bound by its terms. This engagement will be
												contracted and paid exclusively through BuildMatch in
												accordance with the{" "}
												<a
													href="/terms"
													target="_blank"
													rel="noopener noreferrer"
													className="text-primary underline hover:text-primary/80"
												>
													Master Terms of Service
												</a>
												.
											</p>
										</div>
									</AlertDialogDescription>
								</AlertDialogHeader>
								<AlertDialogFooter>
									<AlertDialogCancel>Cancel</AlertDialogCancel>
									<AlertDialogAction
										className="bg-emerald-600 text-white hover:bg-emerald-700"
										onClick={() => onAccept?.(bid)}
									>
										Yes, Accept bid
									</AlertDialogAction>
								</AlertDialogFooter>
							</AlertDialogContent>
						</AlertDialog>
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
									getBidTotalAmount(bid),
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
						bid.pricing_type !== "cost_plus" &&
						bid.pricing_type !== "schedule_of_rates" &&
						bid.bid_milestones &&
						bid.bid_milestones.length > 0 && (
							<div className="border-border/50 border-t pt-2">
								<ProposedMilestonesList
									milestones={bid.bid_milestones}
									totalAmount={getBidTotalAmount(bid)}
								/>
							</div>
						)}

					{/* Hourly Rate Info */}
					{bid.pricing_type === "hourly" && bid.hourly_rate != null && (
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

					{/* Cost Plus: estimated cost + margin */}
					{bid.pricing_type === "cost_plus" && (
						<div className="space-y-1 rounded-lg bg-secondary/50 p-3 text-sm">
							<div className="font-medium">
								Est. cost {formatCurrency(bid.amount)}
								{bid.margin_percent != null && (
									<span className="ml-2 text-muted-foreground">
										+ {bid.margin_percent}% margin
									</span>
								)}
							</div>
							<div className="border-border/50 border-t pt-1 text-muted-foreground text-xs">
								Est. total {formatCurrency(getBidTotalAmount(bid))}
							</div>
						</div>
					)}

					{/* Schedule of Rates: rate items table */}
					{bid.pricing_type === "schedule_of_rates" &&
						Array.isArray(bid.bid_rate_items) &&
						bid.bid_rate_items.length > 0 && (
							<div className="border-border/50 space-y-2 border-t pt-2">
								<p className="font-medium text-sm">Rate schedule</p>
								<div className="overflow-x-auto rounded-md border text-xs">
									<table className="w-full border-collapse">
										<thead>
											<tr className="bg-muted/50">
												<th className="border-border p-2 text-left font-medium">
													Description
												</th>
												<th className="border-border p-2 text-left font-medium">
													Unit
												</th>
												<th className="border-border p-2 text-right font-medium">
													Rate
												</th>
												<th className="border-border p-2 text-right font-medium">
													Qty
												</th>
												<th className="border-border p-2 text-right font-medium">
													Total
												</th>
											</tr>
										</thead>
										<tbody>
											{bid.bid_rate_items
												.sort(
													(a, b) =>
														(a.order_index ?? 0) - (b.order_index ?? 0),
												)
												.map((item) => (
													<tr key={item.id} className="border-border border-t">
														<td className="p-2">{item.description}</td>
														<td className="p-2">{item.unit}</td>
														<td className="p-2 text-right">
															{formatCurrency(item.unit_rate)}
														</td>
														<td className="p-2 text-right">
															{item.estimated_quantity}
														</td>
														<td className="p-2 text-right font-medium">
															{formatCurrency(
																item.line_total ??
																	item.unit_rate * item.estimated_quantity,
															)}
														</td>
													</tr>
												))}
										</tbody>
									</table>
								</div>
								<div className="text-right font-medium text-sm">
									Est. total {formatCurrency(getBidTotalAmount(bid))}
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
		<ContractPreviewDialog
			open={contractPreviewOpen}
			onOpenChange={(open) => {
				if (!open) closeContractPreview();
			}}
			pdfUrl={contractPreviewPdfUrl}
			title="Draft contract preview"
		/>
		</>
	);
}

"use client";

import {
	AlertTriangle,
	CheckCircle,
	Clock,
	Download,
	Shield,
	Star,
	User,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { calculateGST, formatCurrency } from "@/lib/gst";

const PRICING_TYPE_LABELS: Record<string, string> = {
	fixed: "Fixed Fee",
	hourly: "Timesheet (Hourly)",
	lump_sum: "Lump Sum",
	cost_plus: "Cost Plus",
	schedule_of_rates: "Schedule of Rates",
};

import { format } from "date-fns";

interface ComparisonBid {
	id: string;
	subcontractor_id: string;
	subcontractor: {
		full_name: string;
		company_name: string | null;
		subcontractor_profile?: {
			is_gst_registered?: boolean;
			years_experience?: number | null;
		}[];
	};
	amount: number;
	estimated_days: number | null;
	message: string | null;
	exclusions: string | null;
	inclusions: string | null;
	pricing_type?: string;
	hourly_rate?: number;
	estimated_hours?: number;
	is_gst_inclusive?: boolean;
	status: string;
	created_at: string;
}

interface TenderComparisonDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	bids: ComparisonBid[];
	ratings: Map<string, { avgRating: number; totalReviews: number }>;
	insuranceRequired?: boolean;
}

export default function TenderComparisonDialog({
	open,
	onOpenChange,
	bids,
	ratings,
	insuranceRequired,
}: TenderComparisonDialogProps) {
	const [selectedBidIds, setSelectedBidIds] = useState<Set<string>>(
		new Set(bids.filter((b) => b.status === "pending").map((b) => b.id)),
	);

	const selectedBids = bids.filter((b) => selectedBidIds.has(b.id));

	const toggleBid = (id: string) => {
		setSelectedBidIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const getSubProfile = (bid: ComparisonBid) => {
		const sp = bid.subcontractor.subcontractor_profile;
		if (!sp) return null;
		// Handle both array and object shapes from the API
		return Array.isArray(sp) ? sp[0] : sp;
	};

	const getPrice = (bid: ComparisonBid) => {
		const subProfile = getSubProfile(bid);
		const isGstReg = subProfile?.is_gst_registered ?? false;
		if (isGstReg) {
			return calculateGST(bid.amount, bid.is_gst_inclusive ?? true, true)
				.incGst;
		}
		return bid.amount;
	};

	const isGstRegistered = (bid: ComparisonBid) => {
		return getSubProfile(bid)?.is_gst_registered ?? false;
	};

	const lowestPrice =
		selectedBids.length > 0 ? Math.min(...selectedBids.map(getPrice)) : 0;

	const hasAnyExclusions = selectedBids.some((b) => b.exclusions);
	const hasAnyInclusions = selectedBids.some((b) => b.inclusions);

	const exportCSV = () => {
		if (selectedBids.length < 2) {
			toast.error("Select at least 2 bids to export");
			return;
		}
		const headers = [
			"Criteria",
			...selectedBids.map(
				(b) => b.subcontractor.company_name || b.subcontractor.full_name,
			),
		];
		const rows = [
			["Price", ...selectedBids.map((b) => formatCurrency(getPrice(b)))],
			[
				"Pricing Type",
				...selectedBids.map(
					(b) =>
						PRICING_TYPE_LABELS[b.pricing_type || "fixed"] ||
						b.pricing_type ||
						"Fixed Fee",
				),
			],
			[
				"Timeline",
				...selectedBids.map((b) =>
					b.estimated_days
						? `${b.estimated_days} days`
						: b.estimated_hours
							? `${b.estimated_hours} hrs`
							: "Not specified",
				),
			],
			[
				"Rating",
				...selectedBids.map((b) => {
					const r = ratings.get(b.subcontractor_id);
					return r && r.totalReviews > 0
						? `${r.avgRating.toFixed(1)} (${r.totalReviews})`
						: "New";
				}),
			],
			[
				"Experience",
				...selectedBids.map((b) => {
					const exp = getSubProfile(b)?.years_experience;
					return exp ? `${exp} years` : "—";
				}),
			],
			[
				"GST Registered",
				...selectedBids.map((b) => (isGstRegistered(b) ? "Yes" : "No")),
			],
			[
				"Inclusions",
				...selectedBids.map((b) => b.inclusions || "Not Specified"),
			],
			[
				"Exclusions",
				...selectedBids.map((b) => b.exclusions || "Not Specified"),
			],
			["Notes", ...selectedBids.map((b) => b.message || "—")],
			[
				"Submitted",
				...selectedBids.map((b) =>
					format(new Date(b.created_at), "dd MMM yyyy"),
				),
			],
		];
		const csvContent = [headers, ...rows]
			.map((row) =>
				row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
			)
			.join("\n");
		const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `bid-comparison-${format(new Date(), "yyyy-MM-dd")}.csv`;
		a.click();
		URL.revokeObjectURL(url);
		toast.success("Comparison exported");
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] max-w-5xl">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<AlertTriangle className="h-5 w-5 text-amber-500" />
						Tender Comparison
					</DialogTitle>
					<DialogDescription>
						Compare bids side-by-side to level the playing field. Pay attention
						to exclusions — a cheaper bid may cost more once you add back
						missing scope.
					</DialogDescription>
					<div className="flex justify-end">
						<Button
							variant="outline"
							size="sm"
							onClick={exportCSV}
							disabled={selectedBids.length < 2}
						>
							<Download className="mr-1 h-4 w-4" />
							Export CSV
						</Button>
					</div>
				</DialogHeader>

				{/* Bid Selector */}
				{bids.length > 2 && (
					<div className="flex flex-wrap gap-2 border-b pb-2">
						{bids
							.filter((b) => b.status === "pending")
							.map((bid) => (
								<label
									key={bid.id}
									className="flex cursor-pointer items-center gap-2 text-sm"
								>
									<Checkbox
										checked={selectedBidIds.has(bid.id)}
										onCheckedChange={() => toggleBid(bid.id)}
									/>
									<span>
										{bid.subcontractor.company_name ||
											bid.subcontractor.full_name}
									</span>
								</label>
							))}
					</div>
				)}

				<ScrollArea className="max-h-[60vh]">
					{selectedBids.length < 2 ? (
						<p className="py-8 text-center text-muted-foreground">
							Select at least 2 bids to compare.
						</p>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full border-collapse text-sm">
								<thead>
									<tr className="border-b">
										<th className="w-36 p-3 text-left font-semibold text-muted-foreground">
											Criteria
										</th>
										{selectedBids.map((bid) => (
											<th key={bid.id} className="min-w-[180px] p-3 text-left">
												<div className="space-y-1">
													<div className="flex items-center gap-1.5">
														<User className="h-3.5 w-3.5 text-muted-foreground" />
														<span className="truncate font-semibold text-foreground">
															{bid.subcontractor.company_name ||
																bid.subcontractor.full_name}
														</span>
													</div>
													{bid.subcontractor.company_name && (
														<p className="truncate text-muted-foreground text-xs">
															{bid.subcontractor.full_name}
														</p>
													)}
												</div>
											</th>
										))}
									</tr>
								</thead>
								<tbody>
									{/* Price Row */}
									<tr className="border-b bg-muted/30">
										<td className="p-3 font-medium">Price</td>
										{selectedBids.map((bid) => {
											const price = getPrice(bid);
											const isLowest = price === lowestPrice;
											const gstReg = isGstRegistered(bid);
											return (
												<td key={bid.id} className="p-3">
													<div className="space-y-1">
														<span
															className={`font-bold text-base ${isLowest ? "text-emerald-600" : "text-foreground"}`}
														>
															{formatCurrency(price)}
														</span>
														{gstReg && (
															<p className="text-muted-foreground text-xs">
																inc. GST
															</p>
														)}
														{isLowest && (
															<Badge className="border-emerald-500/20 bg-emerald-500/10 text-emerald-600 text-xs">
																Lowest
															</Badge>
														)}
													</div>
												</td>
											);
										})}
									</tr>

									{/* Pricing Type */}
									<tr className="border-b">
										<td className="p-3 font-medium">Type</td>
										{selectedBids.map((bid) => (
											<td key={bid.id} className="p-3">
												<Badge variant="outline" className="text-xs">
													{PRICING_TYPE_LABELS[bid.pricing_type || "fixed"] ||
														bid.pricing_type ||
														"Fixed Fee"}
												</Badge>
												{bid.pricing_type === "hourly" && bid.hourly_rate && (
													<p className="mt-1 text-muted-foreground text-xs">
														${bid.hourly_rate}/hr
													</p>
												)}
											</td>
										))}
									</tr>

									{/* Timeline Row */}
									<tr className="border-b bg-muted/30">
										<td className="p-3 font-medium">Timeline</td>
										{selectedBids.map((bid) => (
											<td key={bid.id} className="p-3">
												{bid.estimated_days ? (
													<span className="flex items-center gap-1">
														<Clock className="h-3.5 w-3.5 text-muted-foreground" />
														{bid.estimated_days} days
													</span>
												) : bid.estimated_hours ? (
													<span className="flex items-center gap-1">
														<Clock className="h-3.5 w-3.5 text-muted-foreground" />
														Est. {bid.estimated_hours} hrs
													</span>
												) : (
													<span className="text-muted-foreground">
														Not specified
													</span>
												)}
											</td>
										))}
									</tr>

									{/* Rating Row */}
									<tr className="border-b">
										<td className="p-3 font-medium">Rating</td>
										{selectedBids.map((bid) => {
											const rating = ratings.get(bid.subcontractor_id);
											return (
												<td key={bid.id} className="p-3">
													{rating && rating.totalReviews > 0 ? (
														<div className="flex items-center gap-1">
															<Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
															<span className="font-medium">
																{rating.avgRating.toFixed(1)}
															</span>
															<span className="text-muted-foreground text-xs">
																({rating.totalReviews})
															</span>
														</div>
													) : (
														<Badge variant="secondary" className="text-xs">
															New
														</Badge>
													)}
												</td>
											);
										})}
									</tr>

									{/* Experience Row */}
									<tr className="border-b bg-muted/30">
										<td className="p-3 font-medium">Experience</td>
										{selectedBids.map((bid) => {
											const exp = getSubProfile(bid)?.years_experience;
											return (
												<td key={bid.id} className="p-3">
													{exp ? (
														`${exp} years`
													) : (
														<span className="text-muted-foreground">—</span>
													)}
												</td>
											);
										})}
									</tr>

									{/* GST Status */}
									<tr className="border-b">
										<td className="p-3 font-medium">GST Registered</td>
										{selectedBids.map((bid) => {
											const gstReg = isGstRegistered(bid);
											return (
												<td key={bid.id} className="p-3">
													{gstReg ? (
														<CheckCircle className="h-4 w-4 text-emerald-500" />
													) : (
														<span className="text-muted-foreground text-xs">
															No
														</span>
													)}
												</td>
											);
										})}
									</tr>

									{/* Exclusions Row - THE KEY ROW */}
									<tr className="border-b bg-amber-50/50 dark:bg-amber-950/20">
										<td className="p-3 font-medium">
											<div className="flex items-center gap-1.5">
												<AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
												Exclusions
											</div>
										</td>
										{selectedBids.map((bid) => (
											<td key={bid.id} className="p-3">
												{bid.exclusions ? (
													<p className="whitespace-pre-wrap text-amber-700 text-sm dark:text-amber-400">
														{bid.exclusions}
													</p>
												) : (
													<span className="font-medium text-destructive text-sm">
														Not Specified
													</span>
												)}
											</td>
										))}
									</tr>

									{/* Inclusions Row */}
									<tr className="border-b bg-emerald-50/50 dark:bg-emerald-950/20">
										<td className="p-3 font-medium">
											<div className="flex items-center gap-1.5">
												<CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
												Inclusions
											</div>
										</td>
										{selectedBids.map((bid) => (
											<td key={bid.id} className="p-3">
												{bid.inclusions ? (
													<p className="whitespace-pre-wrap text-sm">
														{bid.inclusions}
													</p>
												) : (
													<span className="font-medium text-destructive text-sm">
														Not Specified
													</span>
												)}
											</td>
										))}
									</tr>

									{/* Message Row */}
									<tr className="border-b">
										<td className="p-3 font-medium">Notes</td>
										{selectedBids.map((bid) => (
											<td key={bid.id} className="p-3">
												{bid.message ? (
													<p className="line-clamp-4 whitespace-pre-wrap text-muted-foreground text-sm">
														{bid.message}
													</p>
												) : (
													<span className="text-muted-foreground text-xs">
														—
													</span>
												)}
											</td>
										))}
									</tr>

									{/* Date Submitted */}
									<tr>
										<td className="p-3 font-medium">Submitted</td>
										{selectedBids.map((bid) => (
											<td
												key={bid.id}
												className="p-3 text-muted-foreground text-sm"
											>
												{format(new Date(bid.created_at), "dd MMM yyyy")}
											</td>
										))}
									</tr>
								</tbody>
							</table>
						</div>
					)}
				</ScrollArea>

				{hasAnyExclusions && selectedBids.length >= 2 && (
					<div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
						<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
						<p className="text-amber-700 text-xs dark:text-amber-400">
							<strong>Level the bid:</strong> A lower-priced bid with exclusions
							may cost more once you add back missing scope items. Compare
							what's included before accepting.
						</p>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

"use client";

import { ArrowDown, ArrowUp, DollarSign, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { JobVariation } from "./types";

interface VariationSummaryProps {
	variations: JobVariation[];
	originalTotal: number;
	currentTotal: number;
}

export default function VariationSummary({
	variations,
	originalTotal,
	currentTotal,
}: VariationSummaryProps) {
	const approvedVariations = variations.filter((v) => v.status === "approved");
	const pendingVariations = variations.filter((v) => v.status === "pending");

	const totalApprovedChange = approvedVariations.reduce(
		(sum, v) => sum + v.amount_change,
		0,
	);
	const totalPendingChange = pendingVariations.reduce(
		(sum, v) => sum + v.amount_change,
		0,
	);

	const approvedDaysChange = approvedVariations.reduce(
		(sum, v) => sum + v.days_change,
		0,
	);
	const pendingDaysChange = pendingVariations.reduce(
		(sum, v) => sum + v.days_change,
		0,
	);

	return (
		<Card>
			<CardHeader className="pb-3">
				<CardTitle className="flex items-center gap-2 text-lg">
					<TrendingUp className="h-5 w-5" />
					Variation Summary
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="grid grid-cols-2 gap-4">
					<div className="space-y-1">
						<p className="text-muted-foreground text-sm">Original Contract</p>
						<p className="font-semibold text-lg">
							${originalTotal.toLocaleString()}
						</p>
					</div>
					<div className="space-y-1">
						<p className="text-muted-foreground text-sm">Current Value</p>
						<p className="font-semibold text-lg">
							${currentTotal.toLocaleString()}
						</p>
					</div>
				</div>

				{totalApprovedChange !== 0 && (
					<div
						className={`flex items-center justify-between rounded-lg p-3 ${
							totalApprovedChange > 0
								? "bg-green-50 dark:bg-green-950"
								: "bg-red-50 dark:bg-red-950"
						}`}
					>
						<span className="font-medium text-sm">Approved Variations</span>
						<span
							className={`flex items-center gap-1 font-semibold ${
								totalApprovedChange > 0 ? "text-green-600" : "text-red-600"
							}`}
						>
							{totalApprovedChange > 0 ? (
								<ArrowUp className="h-4 w-4" />
							) : (
								<ArrowDown className="h-4 w-4" />
							)}
							${Math.abs(totalApprovedChange).toLocaleString()}
						</span>
					</div>
				)}

				{pendingVariations.length > 0 && (
					<div className="flex items-center justify-between rounded-lg bg-yellow-50 p-3 dark:bg-yellow-950">
						<span className="flex items-center gap-2 font-medium text-sm">
							Pending Variations
							<Badge variant="secondary">{pendingVariations.length}</Badge>
						</span>
						{totalPendingChange !== 0 && (
							<span
								className={`flex items-center gap-1 font-semibold ${
									totalPendingChange > 0 ? "text-green-600" : "text-red-600"
								}`}
							>
								{totalPendingChange > 0 ? "+" : "-"}$
								{Math.abs(totalPendingChange).toLocaleString()}
							</span>
						)}
					</div>
				)}

				{(approvedDaysChange !== 0 || pendingDaysChange !== 0) && (
					<div className="mt-3 border-t pt-3">
						<p className="mb-2 text-muted-foreground text-sm">
							Timeline Changes
						</p>
						<div className="flex items-center gap-4 text-sm">
							{approvedDaysChange !== 0 && (
								<span className="flex items-center gap-1">
									<Badge
										variant={approvedDaysChange > 0 ? "secondary" : "outline"}
									>
										{approvedDaysChange > 0 ? "+" : ""}
										{approvedDaysChange} days approved
									</Badge>
								</span>
							)}
							{pendingDaysChange !== 0 && (
								<span className="flex items-center gap-1">
									<Badge variant="outline">
										{pendingDaysChange > 0 ? "+" : ""}
										{pendingDaysChange} days pending
									</Badge>
								</span>
							)}
						</div>
					</div>
				)}

				<div className="border-t pt-2 text-muted-foreground text-xs">
					Total variations: {variations.length} ({approvedVariations.length}{" "}
					approved, {pendingVariations.length} pending)
				</div>
			</CardContent>
		</Card>
	);
}

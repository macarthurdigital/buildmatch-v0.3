"use client";

import { FileEdit } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import VariationList from "@/components/variations/VariationList";
import VariationSummary from "@/components/variations/VariationSummary";
import { getBidTotalAmount } from "@/lib/bid-utils";
import type { SubcontractorVariationsCardProps } from "./types";

/**
 * Variations and change orders card for subcontractor job detail.
 * Request scope changes or review variation requests from the builder.
 */
export function SubcontractorVariationsCard({
	job,
	variations,
	existingBid,
	profile,
	onRequestVariation,
	onRefresh,
}: SubcontractorVariationsCardProps) {
	if (!existingBid || !profile) return null;

	return (
		<Card>
			<CardHeader>
				<div className="flex items-center justify-between">
					<div>
						<CardTitle className="flex items-center gap-2 text-lg">
							<FileEdit className="h-5 w-5" />
							Variations & Change Orders
						</CardTitle>
						<CardDescription>
							Request scope changes or review variation requests from
							the builder
						</CardDescription>
					</div>
					<Button onClick={onRequestVariation}>
						Request Variation
					</Button>
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				{variations.length > 0 && (
					<VariationSummary
						variations={variations}
						originalTotal={getBidTotalAmount(existingBid)}
						currentTotal={
							getBidTotalAmount(existingBid) + (job.variation_total || 0)
						}
					/>
				)}
				<VariationList
					variations={variations}
					currentUserId={profile.id}
					jobTitle={job.title}
					isBuilder={false}
					onRefresh={onRefresh}
				/>
			</CardContent>
		</Card>
	);
}

import { FileEdit } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import VariationList, {
	type JobVariation,
} from "@/components/variations/VariationList";
import VariationSummary from "@/components/variations/VariationSummary";
import type { Job } from "@/lib/types";
import type { BidWithSubcontractor } from "./types";

interface VariationsSectionProps {
	job: Job;
	acceptedBid: BidWithSubcontractor | undefined;
	variations: JobVariation[];
	profile: { id: string } | null;
	onOpenVariationDialog: () => void;
	onRefresh: () => void;
}

export function VariationsSection({
	job,
	acceptedBid,
	variations,
	profile,
	onOpenVariationDialog,
	onRefresh,
}: VariationsSectionProps) {
	if (job.status !== "in_progress" || !acceptedBid) {
		return null;
	}

	return (
		<Card>
			<CardHeader>
				<div className="flex md:flex-row flex-col gap-6 items-center justify-between">
					<div className="space-y-2">
						<CardTitle className="flex items-center gap-2 text-lg">
							<FileEdit className="h-5 w-5" />
							Variations & Change Orders
						</CardTitle>
						<CardDescription>
							Request scope changes or approve variation requests from the
							subcontractor
						</CardDescription>
					</div>
					<Button onClick={onOpenVariationDialog}>Request Variation</Button>
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				{variations.length > 0 && (
					<VariationSummary
						variations={variations}
						originalTotal={acceptedBid.amount}
						currentTotal={acceptedBid.amount + (job.variation_total || 0)}
					/>
				)}
				<VariationList
					variations={variations}
					currentUserId={profile!.id}
					jobTitle={job.title}
					isBuilder={true}
					onRefresh={onRefresh}
				/>
			</CardContent>
		</Card>
	);
}

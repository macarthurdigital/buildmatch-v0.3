"use client";

import { FileText } from "lucide-react";
import { useState } from "react";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { MilestoneOption } from "@/components/variations/types";
import { Button } from "@/components/ui/button";
import { useJobMilestones } from "@/hooks/useJobMilestones";
import { useJobVariations } from "@/hooks/useJobVariations";
import VariationList from "./VariationList";
import VariationRequestDialog from "./VariationRequestDialog";
import VariationSummary from "./VariationSummary";

interface VariationsSectionProps {
	jobId: string;
	jobTitle: string;
	isBuilder: boolean;
	currentUserId: string;
	otherPartyId: string;
	otherPartyRole: "builder" | "subcontractor";
}

function toMilestoneOptions(milestones: JobMilestone[]): MilestoneOption[] {
	return milestones.map((m, index) => ({
		id: m.id,
		title: m.title,
		amount: m.amount,
		order_index: index,
	}));
}

export default function VariationsSection({
	jobId,
	jobTitle,
	isBuilder,
	currentUserId,
	otherPartyId,
	otherPartyRole,
}: VariationsSectionProps) {
	const { variations, loading: variationsLoading, refetch: refetchVariations } =
		useJobVariations(jobId);
	const { milestones, refetch: refetchMilestones } = useJobMilestones(jobId);
	const [requestDialogOpen, setRequestDialogOpen] = useState(false);

	const currentTotal = milestones.reduce((sum, m) => sum + m.amount, 0);
	const approvedAmountChange = variations
		.filter((v) => v.status === "approved")
		.reduce((sum, v) => sum + v.amount_change, 0);
	const originalTotal = currentTotal - approvedAmountChange;

	const milestoneOptions: MilestoneOption[] = toMilestoneOptions(milestones);

	const handleSuccess = () => {
		refetchVariations();
		refetchMilestones();
		setRequestDialogOpen(false);
	};

	if (!jobId || !currentUserId) {
		return null;
	}

	return (
		<section className="space-y-4">
			<div className="flex items-center justify-between gap-2">
				<h2 className="font-semibold text-lg">Variations</h2>
				<Button
					variant="outline"
					size="sm"
					onClick={() => setRequestDialogOpen(true)}
				>
					<FileText className="mr-2 h-4 w-4" />
					Request variation
				</Button>
			</div>

			{variationsLoading ? (
				<div className="h-24 animate-pulse rounded-lg bg-muted" />
			) : (
				<>
					<VariationSummary
						variations={variations}
						originalTotal={originalTotal}
						currentTotal={currentTotal}
					/>
					<VariationList
						variations={variations}
						currentUserId={currentUserId}
						jobTitle={jobTitle}
						isBuilder={isBuilder}
						onRefresh={refetchVariations}
					/>
				</>
			)}

			<VariationRequestDialog
				open={requestDialogOpen}
				onOpenChange={setRequestDialogOpen}
				jobId={jobId}
				jobTitle={jobTitle}
				requesterId={currentUserId}
				otherPartyId={otherPartyId}
				otherPartyRole={otherPartyRole}
				currentTotal={currentTotal}
				milestones={milestoneOptions}
				onSuccess={handleSuccess}
			/>
		</section>
	);
}

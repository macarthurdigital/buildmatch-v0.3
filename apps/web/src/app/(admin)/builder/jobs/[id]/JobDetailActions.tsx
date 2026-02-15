import { ArrowLeft, UserPlus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TrustSafetyActions } from "@/components/trust-safety/TrustSafetyActions";
import type { Job } from "@/lib/types";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { BidWithSubcontractor } from "./types";

interface JobDetailActionsProps {
	job: Job;
	profile: { id: string } | null;
	acceptedBid: BidWithSubcontractor | undefined;
	milestones: JobMilestone[];
	jobId: string;
	onBack: () => void;
	fetchJobDetails: () => void;
	onOpenInvite?: () => void;
}

export function JobDetailActions({
	job,
	profile,
	acceptedBid,
	milestones,
	jobId,
	onBack,
	fetchJobDetails,
	onOpenInvite,
}: JobDetailActionsProps) {
	return (
		<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<Button
				variant="ghost"
				onClick={onBack}
				className="w-fit gap-2"
			>
				<ArrowLeft className="h-4 w-4" /> Back to Jobs
			</Button>
			<div className="flex flex-wrap gap-2">
				{job.status === "open" && onOpenInvite && (
					<Button variant="outline" onClick={onOpenInvite}>
						<UserPlus className="mr-2 h-4 w-4" />
						Invite Contacts
					</Button>
				)}
				{profile &&
					(job.status === "open" || job.status === "in_progress") && (
						<TrustSafetyActions
							jobId={job.id}
							jobTitle={job.title}
							jobStatus={job.status}
							currentUserProfileId={profile.id}
							currentUserRole="builder"
							otherPartyProfileId={acceptedBid?.subcontractor_id}
							otherPartyName={
								acceptedBid?.subcontractor?.full_name ||
								acceptedBid?.subcontractor?.company_name ||
								""
							}
							hasPaidMilestones={milestones.some((m) => m.status === "paid")}
							onJobCancelled={onBack}
							onIssueReported={fetchJobDetails}
						/>
					)}
				<Button variant="outline" asChild className="min-h-[44px] sm:min-h-0">
					<Link href={`/builder/jobs/${jobId}/edit`}>Edit Job</Link>
				</Button>
			</div>
		</div>
	);
}

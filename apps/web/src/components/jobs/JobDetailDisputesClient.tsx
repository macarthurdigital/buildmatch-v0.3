"use client";

import { useCallback, useState } from "react";
import DisputeResponseDialog from "@/components/disputes/DisputeResponseDialog";
import OpenIssuesSection from "@/components/disputes/OpenIssuesSection";
import type { DisputeDetails } from "@/components/disputes/types";
import MilestoneApprovalDialog from "@/components/milestones/MilestoneApprovalDialog";
import MilestoneCompleteDialog from "@/components/milestones/MilestoneCompleteDialog";
import MilestoneDisputeDialog from "@/components/milestones/MilestoneDisputeDialog";
import MilestoneList, {
	type JobMilestone,
} from "@/components/milestones/MilestoneList";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useJobDisputes } from "@/hooks/useJobDisputes";
import { supabase } from "@/integrations/supabase/client";

export interface JobDetailDisputesClientProps {
	jobId: string;
	userType: "builder" | "subcontractor";
	milestones?: JobMilestone[];
	loading?: boolean;
	onMilestonesChange?: () => void;
	/** For dispute dialog when userType is builder */
	jobTitle?: string;
	reporterId?: string;
	reportedPartyId?: string;
	reportedPartyName?: string;
}

export default function JobDetailDisputesClient({
	jobId,
	userType,
	milestones = [],
	loading = false,
	onMilestonesChange,
	jobTitle = "",
	reporterId = "",
	reportedPartyId,
	reportedPartyName,
}: JobDetailDisputesClientProps) {
	const { profile } = useAuth();
	const currentUserId = profile?.id ?? "";
	const { disputes, refetch } = useJobDisputes(jobId);
	const { toast } = useToast();
	const [responseDialogOpen, setResponseDialogOpen] = useState(false);
	const [selectedDispute, setSelectedDispute] = useState<DisputeDetails | null>(
		null,
	);

	const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
	const [completeDialogMilestone, setCompleteDialogMilestone] =
		useState<JobMilestone | null>(null);
	const [approvalDialogOpen, setApprovalDialogOpen] = useState(false);
	const [approvalDialogMilestone, setApprovalDialogMilestone] =
		useState<JobMilestone | null>(null);
	const [disputeDialogOpen, setDisputeDialogOpen] = useState(false);
	const [disputeDialogMilestone, setDisputeDialogMilestone] =
		useState<JobMilestone | null>(null);

	const handleRespond = (dispute: DisputeDetails) => {
		setSelectedDispute(dispute);
		setResponseDialogOpen(true);
	};

	const handleResponseSuccess = () => {
		refetch();
		setResponseDialogOpen(false);
		setSelectedDispute(null);
	};

	const handleMarkComplete = useCallback((milestone: JobMilestone) => {
		setCompleteDialogMilestone(milestone);
		setCompleteDialogOpen(true);
	}, []);

	const handleApproveAndPay = useCallback((milestone: JobMilestone) => {
		setApprovalDialogMilestone(milestone);
		setApprovalDialogOpen(true);
	}, []);

	const handleDispute = useCallback((milestone: JobMilestone) => {
		setDisputeDialogMilestone(milestone);
		setDisputeDialogOpen(true);
	}, []);

	const handleCompleteDialogComplete = useCallback(
		async (milestone: JobMilestone, photoUrls: string[], notes: string) => {
			const { error } = await supabase
				.from("job_milestones")
				.update({
					status: "work_complete",
					requested_at: new Date().toISOString(),
					progress_photos: photoUrls.length > 0 ? photoUrls : null,
					submission_notes: notes || null,
					updated_at: new Date().toISOString(),
				})
				.eq("id", milestone.id);

			if (error) throw new Error(error.message);
			onMilestonesChange?.();
			setCompleteDialogOpen(false);
			setCompleteDialogMilestone(null);
		},
		[onMilestonesChange],
	);

	const handleApprovalDialogConfirm = useCallback(
		async (milestone: JobMilestone) => {
			try {
				const { error: updateError } = await supabase
					.from("job_milestones")
					.update({
						status: "approved",
						approved_at: new Date().toISOString(),
						updated_at: new Date().toISOString(),
					})
					.eq("id", milestone.id);

				if (updateError) {
					throw new Error(updateError.message);
				}

				const {
					data: { session },
				} = await supabase.auth.getSession();
				if (!session?.access_token) {
					throw new Error("Not authenticated");
				}

				const response = await fetch("/api/stripe/payment-intents/create", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${session.access_token}`,
					},
					body: JSON.stringify({ milestone_id: milestone.id }),
				});

				const data = await response.json();
				if (!response.ok) {
					throw new Error(data.error || "Failed to create payment");
				}

				onMilestonesChange?.();
				setApprovalDialogOpen(false);
				setApprovalDialogMilestone(null);
				toast({
					title: "Milestone approved",
					description:
						data.status === "succeeded"
							? "Payment has been processed."
							: "Payment authorized. Complete capture from the Pay page if required.",
				});
			} catch (err) {
				toast({
					title: "Error",
					description:
						err instanceof Error
							? err.message
							: "Failed to approve and pay milestone",
					variant: "destructive",
				});
				throw err;
			}
		},
		[onMilestonesChange, toast],
	);

	const handleDisputeSuccess = useCallback(() => {
		onMilestonesChange?.();
		setDisputeDialogOpen(false);
		setDisputeDialogMilestone(null);
	}, [onMilestonesChange]);

	if (!currentUserId) {
		return null;
	}

	return (
		<div className="space-y-6">
			<OpenIssuesSection
				disputes={disputes}
				currentUserId={currentUserId}
				onRespond={handleRespond}
			/>

			{milestones.length > 0 && (
				<MilestoneList
					milestones={milestones}
					userType={userType}
					onMarkComplete={handleMarkComplete}
					onApproveAndPay={handleApproveAndPay}
					onDispute={handleDispute}
					onRespondToDispute={handleRespond}
					disputes={disputes}
					currentUserId={currentUserId}
					loading={loading}
				/>
			)}

			{selectedDispute && (
				<DisputeResponseDialog
					open={responseDialogOpen}
					onOpenChange={setResponseDialogOpen}
					dispute={selectedDispute}
					onSuccess={handleResponseSuccess}
				/>
			)}

			<MilestoneCompleteDialog
				milestone={completeDialogMilestone}
				open={completeDialogOpen}
				onOpenChange={(open) => {
					setCompleteDialogOpen(open);
					if (!open) setCompleteDialogMilestone(null);
				}}
				onComplete={handleCompleteDialogComplete}
			/>

			<MilestoneApprovalDialog
				milestone={approvalDialogMilestone}
				open={approvalDialogOpen}
				onOpenChange={(open) => {
					setApprovalDialogOpen(open);
					if (!open) setApprovalDialogMilestone(null);
				}}
				onConfirm={handleApprovalDialogConfirm}
			/>

			<MilestoneDisputeDialog
				milestone={disputeDialogMilestone}
				open={disputeDialogOpen}
				onOpenChange={(open) => {
					setDisputeDialogOpen(open);
					if (!open) setDisputeDialogMilestone(null);
				}}
				jobId={jobId}
				jobTitle={jobTitle}
				reporterId={reporterId}
				reportedPartyId={reportedPartyId}
				reportedPartyName={reportedPartyName}
				onSuccess={handleDisputeSuccess}
			/>
		</div>
	);
}

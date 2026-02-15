"use client";

import MilestoneCompleteDialog from "@/components/milestones/MilestoneCompleteDialog";
import DisputeResponseDialog from "@/components/disputes/DisputeResponseDialog";
import { RefundRequestDialog } from "@/components/refunds/RefundRequestDialog";
import SiteVisitRequestDialog from "@/components/site-visits/SiteVisitRequestDialog";
import VariationRequestDialog from "@/components/variations/VariationRequestDialog";
import type { SubcontractorJobDialogsProps } from "./types";

/**
 * All dialogs for the subcontractor job detail page: site visit request,
 * milestone complete, refund request, dispute response, and variation request.
 * Renders each dialog when its required data is available; state and handlers come from props.
 */
export function SubcontractorJobDialogs({
	job,
	profile,
	existingBid,
	milestones,
	siteVisitDialogOpen,
	setSiteVisitDialogOpen,
	handleSubmitSiteVisit,
	submittingSiteVisit,
	siteVisitRequest,
	jobTitle,
	jobLocation,
	milestoneToComplete,
	showMilestoneCompleteDialog,
	setShowMilestoneCompleteDialog,
	handleMarkMilestoneComplete,
	refundRequestDialogOpen,
	setRefundRequestDialogOpen,
	onRefundSuccess,
	disputeResponseDialogOpen,
	selectedDispute,
	closeDisputeResponseDialog,
	onDisputeResponseSuccess,
	variationDialogOpen,
	setVariationDialogOpen,
	variationCurrentTotal,
	onVariationSuccess,
}: SubcontractorJobDialogsProps) {
	return (
		<>
			{job && (
				<SiteVisitRequestDialog
					open={siteVisitDialogOpen}
					onOpenChange={setSiteVisitDialogOpen}
					onSubmit={handleSubmitSiteVisit}
					jobTitle={jobTitle}
					jobLocation={jobLocation}
					existingDates={siteVisitRequest?.proposed_dates?.map(
						(d: string) => new Date(d)
					)}
					loading={submittingSiteVisit}
				/>
			)}

			<MilestoneCompleteDialog
				milestone={milestoneToComplete}
				open={showMilestoneCompleteDialog}
				onOpenChange={setShowMilestoneCompleteDialog}
				onComplete={handleMarkMilestoneComplete}
			/>

			{job && (
				<RefundRequestDialog
					jobId={job.id}
					open={refundRequestDialogOpen}
					onOpenChange={setRefundRequestDialogOpen}
					onSuccess={onRefundSuccess}
				/>
			)}

			{selectedDispute && (
				<DisputeResponseDialog
					open={disputeResponseDialogOpen}
					onOpenChange={closeDisputeResponseDialog}
					dispute={selectedDispute}
					onSuccess={onDisputeResponseSuccess}
				/>
			)}

			{job && profile && existingBid && (
				<VariationRequestDialog
					open={variationDialogOpen}
					onOpenChange={setVariationDialogOpen}
					jobId={job.id}
					jobTitle={job.title}
					requesterId={profile.id}
					otherPartyId={job.builder_id}
					currentTotal={variationCurrentTotal}
					milestones={milestones.map((m) => ({
						id: m.id,
						title: m.title,
						amount: m.amount,
						order_index: m.order_index,
					}))}
					onSuccess={onVariationSuccess}
				/>
			)}
		</>
	);
}

"use client";

import MilestoneCompleteDialog from "@/components/milestones/MilestoneCompleteDialog";
import DisputeResponseDialog from "@/components/disputes/DisputeResponseDialog";
import SiteVisitRequestDialog from "@/components/site-visits/SiteVisitRequestDialog";
import VariationRequestDialog from "@/components/variations/VariationRequestDialog";
import { parseLocalDateString } from "@/components/site-visits/utils";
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
					existingDates={(() => {
						const proposed = siteVisitRequest?.proposed_dates;
						if (!proposed?.length) return undefined;
						// #region agent log
						const parsed = proposed.map((d: string) => {
							const dt = new Date(d);
							return { raw: d, localY: dt.getFullYear(), localM: dt.getMonth(), localD: dt.getDate() };
						});
						fetch('http://127.0.0.1:7245/ingest/111bf7d5-1afd-40bb-9c6e-53ee92e52510',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'1af01a'},body:JSON.stringify({sessionId:'1af01a',location:'SubcontractorJobDialogs.tsx:existingDates',message:'Load proposed_dates as Date',data:{proposed_dates:proposed,parsedLocal:parsed},timestamp:Date.now(),hypothesisId:'H3'})}).catch(()=>{});
						// #endregion
						return proposed.map((d: string) => parseLocalDateString(d));
					})()}
					existingTimeSlots={siteVisitRequest?.time_slots ?? undefined}
					initialNotes={
						siteVisitRequest?.response_required_from === "subcontractor"
							? siteVisitRequest.builder_notes
							: siteVisitRequest?.subcontractor_notes
					}
					title={
						siteVisitRequest?.response_required_from === "subcontractor"
							? "Counter-Propose Site Visit"
							: "Request Site Visit"
					}
					description={
						siteVisitRequest?.response_required_from === "subcontractor"
							? "Suggest dates and times that work for you. This will replace the builder's current proposal."
							: "Select dates and preferred times you're available to inspect the site before submitting your bid."
					}
					notesLabel={
						siteVisitRequest?.response_required_from === "subcontractor"
							? "Notes for Builder (optional)"
							: "Notes for Builder (optional)"
					}
					notesPlaceholder={
						siteVisitRequest?.response_required_from === "subcontractor"
							? "Share any preferred timing or access questions..."
							: "Any questions about site access..."
					}
					submitLabel={
						siteVisitRequest?.response_required_from === "subcontractor"
							? "Send Counter Proposal"
							: "Request Visit"
					}
					loading={submittingSiteVisit}
				/>
			)}

			<MilestoneCompleteDialog
				milestone={milestoneToComplete}
				open={showMilestoneCompleteDialog}
				onOpenChange={setShowMilestoneCompleteDialog}
				onComplete={handleMarkMilestoneComplete}
			/>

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

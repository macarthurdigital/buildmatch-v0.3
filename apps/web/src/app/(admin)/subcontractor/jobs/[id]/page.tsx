"use client";

/**
 * Subcontractor job detail page: orchestrates layout, tabs (Overview, Documents, Job history),
 * and composes section components that consume useSubcontractorJobDetail. No business logic here.
 */

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ReviewPromptCard from "@/components/reviews/ReviewPromptCard";
import { EscalationBanner } from "@/components/trust-safety/EscalationBanner";
import { StripeDisputesCard } from "@/components/trust-safety/StripeDisputesCard";
import { TrustSafetyActions } from "@/components/trust-safety/TrustSafetyActions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OpenIssuesSection from "@/components/disputes/OpenIssuesSection";
import JobActivityLog from "@/components/jobs/JobActivityLog";
import SubcontractorDefectsSection from "@/components/defects/SubcontractorDefectsSection";
import { useJobHistory } from "@/hooks/useJobHistory";
import { useStartConversation } from "@/hooks/useChat";
import { useProfileRating } from "@/hooks/useProfileRating";
import { useSubcontractorJobDetail } from "./useSubcontractorJobDetail";
import { getBidTotalAmount } from "@/lib/bid-utils";
import { SubcontractorJobOverviewCard } from "./SubcontractorJobOverviewCard";
import { SubcontractorBidCard } from "./SubcontractorBidCard";
import { SubcontractorMilestonesCard } from "./SubcontractorMilestonesCard";
import { SubcontractorVariationsCard } from "./SubcontractorVariationsCard";
import { SubcontractorTimeLogsSection } from "./SubcontractorTimeLogsSection";
import { SubcontractorSiteVisitSection } from "./SubcontractorSiteVisitSection";
import { SubcontractorPostedByCard } from "./SubcontractorPostedByCard";
import { SubcontractorDocumentsTabContent } from "./SubcontractorDocumentsTabContent";
import { SubcontractorJobHistoryTabContent } from "./SubcontractorJobHistoryTabContent";
import { SubcontractorJobDialogs } from "./SubcontractorJobDialogs";
import { ContractPreviewDialog } from "@/components/contracts/ContractPreviewDialog";
import { formatCurrency } from "@/lib/gst";

export default function SubcontractorJobDetail() {
	const params = useParams();
	const id = typeof params.id === "string" ? params.id : params.id?.[0] || "";
	const router = useRouter();
	const { startConversation } = useStartConversation();
	const detail = useSubcontractorJobDetail(id);
	const builderRating = useProfileRating(detail.job?.builder_id);
	const { entries: jobHistoryEntries, loading: jobHistoryLoading } =
		useJobHistory(id);

	const {
		job,
		profile,
		loading,
		fetchJobDetails,
		disputes,
		existingBid,
		milestones,
		timeLogs,
		siteVisitRequest,
		completionRequest,
		variations,
		signedImageUrls,
		bidAmount,
		setBidAmount,
		bidMessage,
		setBidMessage,
		inclusions,
		setInclusions,
		exclusions,
		setExclusions,
		estimatedDays,
		setEstimatedDays,
		hasWorkedWithBuilder,
		completedJobsWithBuilder,
		swmsFile,
		setSwmsFile,
		swmsUrl,
		setSwmsUrl,
		uploadingSwms,
		pricingType,
		setPricingType,
		hourlyRate,
		setHourlyRate,
		estimatedHours,
		setEstimatedHours,
		estimatedWorkers,
		setEstimatedWorkers,
		durationType,
		setDurationType,
		marginPercent,
		setMarginPercent,
		rateItems,
		setRateItems,
		scheduleOfRatesTotal,
		isGstInclusive,
		setIsGstInclusive,
		quoteValidityDays,
		setQuoteValidityDays,
		isGstRegistered,
		bidInsurancePL,
		setBidInsurancePL,
		bidInsuranceWC,
		setBidInsuranceWC,
		insuranceDetails,
		insuranceWarrantyAccepted,
		setInsuranceWarrantyAccepted,
		hasExpiredInsurance,
		proposedMilestones,
		setProposedMilestones,
		bidAmountNum,
		hourlyRateNum,
		estimatedHoursNum,
		estimatedWorkersNum,
		totalEstimatedHours,
		totalEstimatedAmount,
		gstBreakdown,
		commissionRule,
		payoutBreakdownItems,
		payoutBuilderPaysIncGst,
		payoutFeeIncGst,
		payoutYouGetPaidNet,
		bidAccepted,
		submitting,
		requestingCompletion,
		submittingTimeLog,
		processingMilestone,
		submittingSiteVisit,
		siteVisitDialogOpen,
		setSiteVisitDialogOpen,
		myReview,
		otherReview,
		showBidConfirmDialog,
		setShowBidConfirmDialog,
		showScopeSkipDialog,
		setShowScopeSkipDialog,
		milestoneToComplete,
		showMilestoneCompleteDialog,
		setShowMilestoneCompleteDialog,
		showCompletionConfirm,
		setShowCompletionConfirm,
		variationDialogOpen,
		setVariationDialogOpen,
		refundRequestDialogOpen,
		setRefundRequestDialogOpen,
		disputeResponseDialogOpen,
		selectedDispute,
		setDisputeResponseDialogOpen,
		setSelectedDispute,
		handleRequestHourlyJobCompletion,
		previewingContract,
		hasPreviewedContract,
		termsAccepted,
		setTermsAccepted,
		handlePreviewContract,
		handleBidFormSubmit,
		handleSubmitBid,
		handleWithdrawBid,
		handleOpenMilestoneComplete,
		handleMarkMilestoneComplete,
		handleSubmitSiteVisit,
		handleCancelSiteVisit,
		handleSubmitTimeLog,
		openDisputeResponse,
		closeDisputeResponseDialog,
		onDisputeResponseSuccess,
		contractPreviewPdfUrl,
		contractPreviewOpen,
		closeContractPreview,
	} = detail;

	if (loading) {
		return (
			<div className="space-y-6">
				<div className="h-8 w-48 animate-pulse rounded bg-muted" />
				<Card>
					<CardContent className="pt-6">
						<div className="h-64 animate-pulse rounded-lg bg-muted" />
					</CardContent>
				</Card>
			</div>
		);
	}

	if (!job) {
		return (
			<div className="py-12 text-center">
				<p className="text-muted-foreground">Job not found</p>
				<Button asChild className="mt-4">
					<Link href="/subcontractor/jobs">Back to Jobs</Link>
				</Button>
			</div>
		);
	}

	return (
		<>
			<div className="space-y-6">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<Button
						variant="ghost"
						onClick={() => router.push("/subcontractor/jobs")}
						className="w-fit gap-2"
					>
						<ArrowLeft className="h-4 w-4" /> Back to Jobs
					</Button>
					{profile &&
						bidAccepted &&
						(job.status === "open" || job.status === "in_progress") && (
							<div className="w-full sm:w-auto">
								<TrustSafetyActions
									jobId={job.id}
									jobTitle={job.title}
									jobStatus={job.status}
									currentUserProfileId={profile.id}
									currentUserRole="subcontractor"
									otherPartyProfileId={job.builder_id}
									otherPartyName={
										(job as any).builder?.full_name ||
										(job as any).builder?.company_name
									}
									hasPaidMilestones={milestones.some((m) => m.status === "paid")}
									onJobCancelled={() => router.push("/subcontractor/jobs")}
									onIssueReported={fetchJobDetails}
								/>
							</div>
						)}
				</div>

				<Tabs defaultValue="overview" className="space-y-4">
					<div className="overflow-x-auto">
						<TabsList className="inline-flex ">
							<TabsTrigger value="overview" className="shrink-0">Overview</TabsTrigger>
							<TabsTrigger value="documents" className="shrink-0">Documents</TabsTrigger>
							<TabsTrigger value="job-history" className="shrink-0">Job history</TabsTrigger>
						</TabsList>
					</div>
					<TabsContent value="overview" className="mt-4">
						<div className="grid gap-6 lg:grid-cols-3">
					<div className="space-y-6 lg:col-span-2">
						<SubcontractorJobOverviewCard
							job={job}
							signedImageUrls={signedImageUrls}
						/>

						{profile && (
							<OpenIssuesSection
								disputes={disputes}
								currentUserId={profile.id}
								onRespond={openDisputeResponse}
							/>
						)}

						{/* Defects - when bid accepted (docs/depo moved to Documents tab) */}
						{bidAccepted && job && (
							<SubcontractorDefectsSection jobId={job.id} />
						)}

						{bidAccepted && milestones.length > 0 && (
							<SubcontractorMilestonesCard
								milestones={milestones}
								processingMilestone={processingMilestone}
								onMarkComplete={handleOpenMilestoneComplete}
							/>
						)}

						{job.status === "in_progress" && bidAccepted && existingBid && (
							<SubcontractorVariationsCard
								job={job}
								variations={variations}
								existingBid={existingBid}
								profile={profile}
								onRequestVariation={() => setVariationDialogOpen(true)}
								onRefresh={fetchJobDetails}
							/>
						)}

						{bidAccepted && job && <JobActivityLog jobId={job.id} />}

						{/* Escalation Banner - Show for in-progress jobs */}
						{job.status === "in_progress" && bidAccepted && (
							<EscalationBanner issueType="dispute" />
						)}

						<StripeDisputesCard jobId={id} role="subcontractor" />

						{bidAccepted &&
							existingBid?.pricing_type === "hourly" &&
							existingBid.hourly_rate && (
								<SubcontractorTimeLogsSection
									job={job}
									existingBid={existingBid}
									timeLogs={timeLogs}
									completionRequest={completionRequest}
									requestingCompletion={requestingCompletion}
									showCompletionConfirm={showCompletionConfirm}
									setShowCompletionConfirm={setShowCompletionConfirm}
									onRequestCompletion={handleRequestHourlyJobCompletion}
									onSubmitTimeLog={handleSubmitTimeLog}
									submittingTimeLog={submittingTimeLog}
								/>
							)}

						<SubcontractorSiteVisitSection
							jobStatus={job.status}
							siteVisitRequest={siteVisitRequest}
							onEdit={() => setSiteVisitDialogOpen(true)}
							onCancel={handleCancelSiteVisit}
						/>

						{/* Review Prompt - Show when job is completed */}
						{job.status === "completed" && bidAccepted && job.builder && (
							<ReviewPromptCard
								jobId={job.id}
								jobTitle={job.title}
								otherPartyName={
									job.builder.company_name || job.builder.full_name
								}
								userType="subcontractor"
								hasSubmittedReview={!!myReview}
								isReviewVisible={myReview?.is_visible ?? false}
								otherPartySubmitted={!!otherReview}
							/>
						)}

						{job.builder && (
							<SubcontractorPostedByCard
								job={job}
								builderRating={builderRating}
								onMessageBuilder={async (builderId) => {
									const conversationId = await startConversation(builderId, id);
									if (conversationId) {
										router.push(
											`/subcontractor/messages?conversation=${conversationId}`
										);
									}
								}}
							/>
						)}
					</div>
					<div className="space-y-6">
						<SubcontractorBidCard
							job={job}
							existingBid={existingBid}
							bidAccepted={bidAccepted}
							milestones={milestones}
							bidAmount={bidAmount}
							setBidAmount={setBidAmount}
							bidMessage={bidMessage}
							setBidMessage={setBidMessage}
							inclusions={inclusions}
							setInclusions={setInclusions}
							exclusions={exclusions}
							setExclusions={setExclusions}
							estimatedDays={estimatedDays}
							setEstimatedDays={setEstimatedDays}
							pricingType={pricingType}
							setPricingType={setPricingType}
							hourlyRate={hourlyRate}
							setHourlyRate={setHourlyRate}
							estimatedHours={estimatedHours}
							setEstimatedHours={setEstimatedHours}
							estimatedWorkers={estimatedWorkers}
							setEstimatedWorkers={setEstimatedWorkers}
							durationType={durationType}
							setDurationType={setDurationType}
							marginPercent={marginPercent}
							setMarginPercent={setMarginPercent}
							rateItems={rateItems}
							setRateItems={setRateItems}
							scheduleOfRatesTotal={scheduleOfRatesTotal}
							isGstInclusive={isGstInclusive}
							setIsGstInclusive={setIsGstInclusive}
							quoteValidityDays={quoteValidityDays}
							setQuoteValidityDays={setQuoteValidityDays}
							isGstRegistered={isGstRegistered}
							bidInsurancePL={bidInsurancePL}
							setBidInsurancePL={setBidInsurancePL}
							bidInsuranceWC={bidInsuranceWC}
							setBidInsuranceWC={setBidInsuranceWC}
							insuranceDetails={insuranceDetails}
							insuranceWarrantyAccepted={insuranceWarrantyAccepted}
							setInsuranceWarrantyAccepted={setInsuranceWarrantyAccepted}
							hasExpiredInsurance={hasExpiredInsurance}
							proposedMilestones={proposedMilestones}
							setProposedMilestones={setProposedMilestones}
							swmsFile={swmsFile}
							setSwmsFile={setSwmsFile}
							swmsUrl={swmsUrl}
							setSwmsUrl={setSwmsUrl}
							bidAmountNum={bidAmountNum}
							hourlyRateNum={hourlyRateNum}
							estimatedHoursNum={estimatedHoursNum}
							estimatedWorkersNum={estimatedWorkersNum}
							totalEstimatedHours={totalEstimatedHours}
							totalEstimatedAmount={totalEstimatedAmount}
							commissionRule={commissionRule}
							completedJobsWithBuilder={completedJobsWithBuilder}
							payoutBreakdownItems={payoutBreakdownItems}
							payoutBuilderPaysIncGst={payoutBuilderPaysIncGst}
							payoutFeeIncGst={payoutFeeIncGst}
							payoutYouGetPaidNet={payoutYouGetPaidNet}
							showBidConfirmDialog={showBidConfirmDialog}
							setShowBidConfirmDialog={setShowBidConfirmDialog}
							showScopeSkipDialog={showScopeSkipDialog}
							setShowScopeSkipDialog={setShowScopeSkipDialog}
							previewingContract={previewingContract}
							hasPreviewedContract={hasPreviewedContract}
							termsAccepted={termsAccepted}
							setTermsAccepted={setTermsAccepted}
							handlePreviewContract={handlePreviewContract}
							formatCurrency={formatCurrency}
							handleBidFormSubmit={handleBidFormSubmit}
							handleSubmitBid={handleSubmitBid}
							handleWithdrawBid={handleWithdrawBid}
							submitting={submitting}
						/>
					</div>
				</div>
					</TabsContent>
					<TabsContent value="documents" className="mt-4">
						<SubcontractorDocumentsTabContent
							bidAccepted={bidAccepted}
							job={job}
							onRefresh={fetchJobDetails}
						/>
					</TabsContent>
					<TabsContent value="job-history" className="mt-4">
						<SubcontractorJobHistoryTabContent
							job={job}
							jobHistoryEntries={jobHistoryEntries}
							jobHistoryLoading={jobHistoryLoading}
							onSuccess={fetchJobDetails}
							onOpenRefundRequest={() => setRefundRequestDialogOpen(true)}
						/>
					</TabsContent>
				</Tabs>
			</div>
			<SubcontractorJobDialogs
				job={job}
				profile={profile}
				existingBid={existingBid}
				milestones={milestones}
				siteVisitDialogOpen={siteVisitDialogOpen}
				setSiteVisitDialogOpen={setSiteVisitDialogOpen}
				handleSubmitSiteVisit={handleSubmitSiteVisit}
				submittingSiteVisit={submittingSiteVisit}
				siteVisitRequest={siteVisitRequest}
				jobTitle={job.title}
				jobLocation={`${job.suburb ? job.suburb + ", " : ""}${job.state || job.location}`}
				milestoneToComplete={milestoneToComplete}
				showMilestoneCompleteDialog={showMilestoneCompleteDialog}
				setShowMilestoneCompleteDialog={setShowMilestoneCompleteDialog}
				handleMarkMilestoneComplete={handleMarkMilestoneComplete}
				refundRequestDialogOpen={refundRequestDialogOpen}
				setRefundRequestDialogOpen={setRefundRequestDialogOpen}
				onRefundSuccess={fetchJobDetails}
				disputeResponseDialogOpen={disputeResponseDialogOpen}
				selectedDispute={selectedDispute}
				closeDisputeResponseDialog={closeDisputeResponseDialog}
				onDisputeResponseSuccess={onDisputeResponseSuccess}
				variationDialogOpen={variationDialogOpen}
				setVariationDialogOpen={setVariationDialogOpen}
				variationCurrentTotal={
					existingBid ? getBidTotalAmount(existingBid) + (job.variation_total || 0) : 0
				}
				onVariationSuccess={fetchJobDetails}
			/>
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
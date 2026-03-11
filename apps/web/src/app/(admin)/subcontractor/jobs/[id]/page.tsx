"use client";

/**
 * Subcontractor job detail page: orchestrates layout, tabs (Overview, Documents, Job history),
 * and composes section components that consume useSubcontractorJobDetail. No business logic here.
 */

import { ArrowLeft, BookOpen, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ReviewPromptCard from "@/components/reviews/ReviewPromptCard";
import { EscalationBanner } from "@/components/trust-safety/EscalationBanner";
import { StripeDisputesCard } from "@/components/trust-safety/StripeDisputesCard";
import { TrustSafetyActions } from "@/components/trust-safety/TrustSafetyActions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OpenIssuesSection from "@/components/disputes/OpenIssuesSection";
import JobActivityLog from "@/components/jobs/JobActivityLog";
import { JobPlansAndSchedulesSection } from "@/components/jobs/JobPlansAndSchedulesSection";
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
import StartDateRequestBanner from "@/components/jobs/StartDateRequestBanner";
import RateProgressList from "@/components/rate-progress/RateProgressList";
import RateProgressForm from "@/components/rate-progress/RateProgressForm";
import { SubcontractorSiteDiaryTab } from "@/components/site-diary/SubcontractorSiteDiaryTab";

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
		rateProgressLogs,
		bidRateItemsForProgress,
		submittingRateProgress,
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
		handleAcceptSiteVisit,
		handleCancelSiteVisit,
		handleSubmitTimeLog,
		handleSubmitRateProgress,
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
					<div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
						{job.status === "in_progress" && bidAccepted && job.builder && (
							<Button
								onClick={async () => {
									const conversationId = await startConversation(
										job.builder!.id,
										id,
									);
									if (conversationId) {
										router.push(
											`/subcontractor/messages?conversation=${conversationId}`,
										);
									}
								}}
								className="w-full sm:w-auto"
							>
								<MessageSquare className="mr-2 h-4 w-4" />
								Message Builder
							</Button>
						)}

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
										hasPaidMilestones={milestones.some(
											(m) => m.status === "paid",
										)}
										onJobCancelled={() => router.push("/subcontractor/jobs")}
										onIssueReported={fetchJobDetails}
									/>
								</div>
							)}
					</div>
				</div>

				<Tabs defaultValue="overview" className="space-y-4">
					<div className="overflow-x-auto">
						<TabsList className="inline-flex ">
							<TabsTrigger value="overview" className="shrink-0">Overview</TabsTrigger>
							<TabsTrigger value="site-diary" className="shrink-0">Site Diary</TabsTrigger>
							<TabsTrigger value="documents" className="shrink-0">Documents</TabsTrigger>
							<TabsTrigger value="job-history" className="shrink-0">Job history</TabsTrigger>
						</TabsList>
					</div>
					<TabsContent value="overview" className="mt-4  ">
						<div className="space-y-4">
							{profile && bidAccepted && job.status === "in_progress" && (
								<StartDateRequestBanner
									jobId={job.id}
									proposedStartDate={job.proposed_start_date ?? null}
									confirmedStartDate={job.confirmed_start_date ?? null}
									startDateStatus={
										(job.start_date_status as any) ?? "none"
									}
									builderSuggestedStartDate={
										job.builder_suggested_start_date ?? null
									}
									builderId={job.builder_id}
									subcontractorId={profile.id}
									subcontractorName={profile.full_name ?? "Subcontractor"}
									jobTitle={job.title}
									role="subcontractor"
									onUpdated={fetchJobDetails}
								/>
							)}

							<div className="grid gap-6 lg:grid-cols-3">
					<div className="space-y-6 p-2 lg:col-span-2 ">
						<SubcontractorJobOverviewCard
							job={job}
							signedImageUrls={signedImageUrls}
						/>

						<JobPlansAndSchedulesSection jobId={job.id} />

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

						{bidAccepted &&
							existingBid?.pricing_type === "schedule_of_rates" &&
							bidRateItemsForProgress.length > 0 && (
								<>
									<RateProgressList
										logs={rateProgressLogs}
										rateItems={bidRateItemsForProgress}
										userType="subcontractor"
									/>
									{job.status === "in_progress" && (
										<RateProgressForm
											rateItems={bidRateItemsForProgress}
											onSubmit={handleSubmitRateProgress}
											loading={submittingRateProgress}
										/>
									)}

									{job.status === "in_progress" && (
										<Card>
											<CardHeader>
												<CardTitle className="text-lg">
													Finish the job
												</CardTitle>
												<CardDescription>
													When all work is done, mark the job complete so the
													builder can approve any final progress logs and
													close it out.
												</CardDescription>
											</CardHeader>
											<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
												<div className="text-muted-foreground text-sm">
													{completionRequest?.status === "approved"
														? "Approved by builder."
														: completionRequest?.status === "requested"
															? "Waiting for builder approval."
															: "Not marked complete yet."}
												</div>
												<Button
													onClick={() => setShowCompletionConfirm(true)}
													disabled={
														requestingCompletion ||
														completionRequest?.status === "requested" ||
														completionRequest?.status === "approved"
													}
												>
													{completionRequest?.status === "requested"
														? "Sent"
														: requestingCompletion
															? "Sending…"
															: "Mark job complete"}
												</Button>
											</CardContent>
											<AlertDialog
												open={showCompletionConfirm}
												onOpenChange={setShowCompletionConfirm}
											>
												<AlertDialogContent>
													<AlertDialogHeader>
														<AlertDialogTitle>
															Mark Job Complete?
														</AlertDialogTitle>
														<AlertDialogDescription>
															This will notify the builder that all work is
															finished. They will review any final progress
															logs and close out the job.
														</AlertDialogDescription>
													</AlertDialogHeader>
													<AlertDialogFooter>
														<AlertDialogCancel>Cancel</AlertDialogCancel>
														<AlertDialogAction
															onClick={async () => {
																await handleRequestHourlyJobCompletion();
																setShowCompletionConfirm(false);
															}}
															disabled={requestingCompletion}
														>
															{requestingCompletion
																? "Sending…"
																: "Confirm"}
														</AlertDialogAction>
													</AlertDialogFooter>
												</AlertDialogContent>
											</AlertDialog>
										</Card>
									)}
								</>
							)}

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
							onAccept={handleAcceptSiteVisit}
							onEdit={() => setSiteVisitDialogOpen(true)}
							onCancel={handleCancelSiteVisit}
							loading={submittingSiteVisit}
						/>

						{/* Review Prompt - Show when job is completed */}
						{job.status === "completed" && bidAccepted && job.builder && (
							<ReviewPromptCard
								jobId={job.id}
								jobTitle={job.title}
								otherPartyName={
									job.builder.company_name || job.builder.full_name
								}
								otherPartyProfileId={job.builder_id}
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
					<div className="space-y-6 py-2 ">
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
							</div>
					</TabsContent>
					<TabsContent value="site-diary" className="mt-4">
						{bidAccepted ? (
							<SubcontractorSiteDiaryTab
								jobId={job.id}
								jobTitle={job.title}
								ownerSubcontractorId={profile?.id}
							/>
						) : (
							<Card>
								<CardContent className="py-12 text-center text-muted-foreground">
									<BookOpen className="mx-auto mb-4 h-12 w-12" />
									<p>
										Your private site diary becomes available once your bid is
										accepted.
									</p>
								</CardContent>
							</Card>
						)}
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
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import TenderComparisonDialog from "@/components/bids/TenderComparisonDialog";
import ReviewPromptCard from "@/components/reviews/ReviewPromptCard";
import { PendingReviewsRequiredDialog } from "@/components/reviews/PendingReviewsRequiredDialog";
import { EscalationBanner } from "@/components/trust-safety/EscalationBanner";
import { StripeDisputesCard } from "@/components/trust-safety/StripeDisputesCard";
import VariationRequestDialog from "@/components/variations/VariationRequestDialog";
import { useAuth } from "@/hooks/useAuth";
import { useJobHistory } from "@/hooks/useJobHistory";
import { useBuilderJobDetail } from "./useBuilderJobDetail";
import { JobDetailActions } from "./JobDetailActions";
import { JobOverviewCard } from "./JobOverviewCard";
import { MilestonesSection } from "./MilestonesSection";
import { HourlyJobSection } from "./HourlyJobSection";
import { VariationsSection } from "./VariationsSection";
import { BidsSection } from "./BidsSection";
import { JobStatisticsCard } from "./JobStatisticsCard";
import { SiteVisitsSection } from "./SiteVisitsSection";
import { JobHistoryTabContent } from "./JobHistoryTabContent";
import { AddPaymentMethodRequiredDialog } from "@/components/stripe/AddPaymentMethodRequiredDialog";
import { TimeLogRejectDialog } from "@/components/time-tracking/TimeLogRejectDialog";
import JobDefectsSection from "@/components/defects/JobDefectsSection";
import ShareableLinkGenerator from "@/components/invites/ShareableLinkGenerator";
import InviteContactsDialog from "@/components/jobs/InviteContactsDialog";
import JobDepository from "@/components/jobs/JobDepository";
import JobDocumentsSection from "@/components/jobs/JobDocumentsSection";
import { JobPlansAndSchedulesSection } from "@/components/jobs/JobPlansAndSchedulesSection";
import JobInvoicesTab from "@/components/jobs/JobInvoicesTab";
import StartDateRequestBanner from "@/components/jobs/StartDateRequestBanner";
import MilestoneDisputeDialog from "@/components/milestones/MilestoneDisputeDialog";
import { Link2, Receipt } from "lucide-react";
import type { BuilderJobDetailInitialData } from "./types";

interface BuilderJobDetailClientProps {
	jobId: string;
	initialData?: BuilderJobDetailInitialData | null;
}

export default function BuilderJobDetailClient({
	jobId,
	initialData,
}: BuilderJobDetailClientProps) {
	const router = useRouter();
	const { profile } = useAuth();
	const data = useBuilderJobDetail(jobId, { initialData });
	// Prefer history entries from the live query data so refetches update the
	// history tab without a separate client fetch. Fall back to server initialData
	// on the very first render before the query resolves.
	const { entries: jobHistoryEntries, loading: jobHistoryLoading } =
		useJobHistory(jobId, {
			initialEntries: data.jobHistoryEntries ?? initialData?.jobHistoryEntries,
		});

	const handleBack = () => {
		router.push("/builder/jobs" as Parameters<typeof router.push>[0]);
	};

	if (data.loading) {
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

	if (!data.job) {
		return (
			<div className="py-12 text-center">
				<p className="text-muted-foreground">Job not found</p>
				<Button asChild className="mt-4">
					<Link href={"/builder/jobs" as const}>Back to Jobs</Link>
				</Button>
			</div>
		);
	}

	return (
		<>
			<div className="min-w-0 max-w-full space-y-6">
				<JobDetailActions
					job={data.job}
					profile={profile}
					acceptedBid={data.acceptedBid}
					milestones={data.milestones}
					jobId={jobId}
					onBack={handleBack}
					fetchJobDetails={data.fetchJobDetails}
					onOpenInvite={() => data.setInviteDialogOpen(true)}
				/>

				<Tabs defaultValue="overview" className="space-y-4">
					<div className="overflow-x-auto">
						<TabsList className="inline-flex w-full md:w-auto min-w-fit">
							<TabsTrigger value="overview" className="shrink-0">
								Overview
							</TabsTrigger>
							<TabsTrigger value="documents" className="shrink-0">
								Documents
							</TabsTrigger>
							{/* <TabsTrigger value="invoices" className="shrink-0">
								<Receipt className="mr-1.5 h-4 w-4" />
								Invoices
							</TabsTrigger> */}
							<TabsTrigger value="job-history" className="shrink-0">
								Job history
							</TabsTrigger>
						</TabsList>
					</div>
					<TabsContent value="overview" className="mt-4">
						<div className="grid min-w-0 gap-6 lg:grid-cols-3 ">
							<div className="min-w-0 space-y-6 lg:col-span-2 ">
								{data.job.status === "in_progress" && data.acceptedBid && profile && (
									<StartDateRequestBanner
										jobId={data.job.id}
										proposedStartDate={data.job.proposed_start_date ?? null}
										confirmedStartDate={data.job.confirmed_start_date ?? null}
										startDateStatus={
											(data.job.start_date_status as
												| "none"
												| "proposed"
												| "approved"
												| "alternate_proposed") ?? "none"
										}
										builderSuggestedStartDate={
											data.job.builder_suggested_start_date ?? null
										}
										builderId={data.job.builder_id}
										subcontractorId={data.acceptedBid.subcontractor_id}
										subcontractorName={
											data.acceptedBid.subcontractor?.full_name ??
											data.acceptedBid.subcontractor?.company_name ??
											"Subcontractor"
										}
										jobTitle={data.job.title}
										role="builder"
										onUpdated={data.fetchJobDetails}
									/>
								)}
								<JobOverviewCard job={data.job} />

								<JobPlansAndSchedulesSection jobId={data.job.id} isBuilder onRefresh={data.fetchJobDetails} />

								{(data.job.status === "in_progress" ||
									data.job.status === "completed") && (
									<JobDefectsSection jobId={data.job.id} />
								)}

								<MilestonesSection
									job={data.job}
									acceptedBid={data.acceptedBid}
									milestones={data.milestones}
									onApprove={data.handleApproveMilestone}
									onApproveAndPay={data.handleApproveAndPayMilestone}
									onDispute={data.handleDisputeMilestone}
									onPay={data.handlePayMilestone}
									loading={data.processingMilestone}
									processingMilestoneId={data.processingMilestoneId}
									milestonePaymentError={data.milestonePaymentError}
									onDismissPaymentError={data.handleDismissMilestonePaymentError}
								/>

								<HourlyJobSection
									job={data.job}
									acceptedBid={data.acceptedBid}
									timeLogs={data.timeLogs}
									completionRequest={data.completionRequest}
									approvingCompletion={data.approvingCompletion}
									hourlyPaymentIntent={data.hourlyPaymentIntent}
									payingHourly={data.payingHourly}
									hourlyPaymentError={data.hourlyPaymentError}
									onDismissPaymentError={data.handleDismissHourlyPaymentError}
									refundableRemainingByStripePiId={
										data.refundableRemainingByStripePiId
									}
									getApprovedTimeLogsTotal={data.getApprovedTimeLogsTotal}
									onApproveCompletion={data.handleApproveHourlyJobCompletion}
									onPayHourly={data.handlePayHourly}
									onRefundHourly={data.handleRefundHourly}
									onApproveTimeLog={data.handleApproveTimeLog}
									onRejectTimeLog={data.handleRejectTimeLog}
									processingTimeLog={data.processingTimeLog}
									refunding={data.refunding}
								/>

								<VariationsSection
									job={data.job}
									acceptedBid={data.acceptedBid}
									variations={data.variations}
									profile={profile}
									onOpenVariationDialog={() =>
										data.setVariationDialogOpen(true)
									}
									onRefresh={data.fetchJobDetails}
								/>

								{data.job.status === "completed" && data.acceptedBid && (
									<ReviewPromptCard
										jobId={data.job.id}
										jobTitle={data.job.title}
										otherPartyName={data.acceptedBid.subcontractor.full_name}
										otherPartyProfileId={data.acceptedBid.subcontractor_id}
										userType="builder"
										hasSubmittedReview={!!data.myReview}
										isReviewVisible={data.myReview?.is_visible ?? false}
										otherPartySubmitted={!!data.otherReview}
									/>
								)}

								{data.job.status === "in_progress" && data.acceptedBid && (
									<EscalationBanner issueType="dispute" />
								)}

								<StripeDisputesCard jobId={jobId} role="builder" />

								<SiteVisitsSection
									siteVisits={data.siteVisits}
									onAccept={data.handleAcceptSiteVisit}
									onCounter={data.handleCounterSiteVisit}
									onReject={data.handleRejectSiteVisit}
									processingSiteVisit={data.processingSiteVisit}
								/>
							</div>

							<div className="min-w-0 space-y-6 ">
								<JobStatisticsCard
									job={data.job}
									bids={data.bids}
									pendingBids={data.pendingBids}
									milestones={data.milestones}
									timeLogs={data.timeLogs}
									acceptedBid={data.acceptedBid}
									refundableRemainingByStripePiId={
										data.refundableRemainingByStripePiId
									}
									hourlyPaymentIntent={data.hourlyPaymentIntent}
								/>
								<BidsSection
									job={data.job}
									bids={data.bids}
									pendingBids={data.pendingBids}
									acceptedBid={data.acceptedBid}
									subcontractorRatings={data.subcontractorRatings}
									jobId={jobId}
									onAccept={data.handleAcceptBid}
									onReject={data.handleRejectBid}
									compareDialogOpen={data.compareDialogOpen}
									setCompareDialogOpen={data.setCompareDialogOpen}
								/>
								{data.job.status === "open" && (
									<Card>
										<CardHeader>
											<CardTitle className="flex items-center gap-2 text-lg">
												<Link2 className="h-5 w-5" />
												Invite Off-Platform Subcontractors
											</CardTitle>
											<CardDescription>
												Share a link with subcontractors who are not yet on BuildMatch.
											</CardDescription>
										</CardHeader>
										<CardContent>
											<ShareableLinkGenerator
												inviteType="job"
												jobId={data.job.id}
											/>
										</CardContent>
									</Card>
								)}
							</div>
						</div>
					</TabsContent>
					<TabsContent value="documents" className="mt-4">
						<div className="min-w-0 space-y-6">
							<JobDocumentsSection
								jobId={data.job.id}
								isBuilder
								onRefresh={data.fetchJobDetails}
							/>
							<JobDepository jobId={data.job.id} ownerType="builder" />
						</div>
					</TabsContent>
					<TabsContent value="invoices" className="mt-4">
						<JobInvoicesTab jobId={data.job.id} onRefresh={data.fetchJobDetails} />
					</TabsContent>
					<TabsContent value="job-history" className="mt-4">
						<JobHistoryTabContent
							jobHistoryEntries={jobHistoryEntries}
							jobHistoryLoading={jobHistoryLoading}
						/>
					</TabsContent>
				</Tabs>
			</div>

			{data.acceptedBid && profile && (
				<VariationRequestDialog
					open={data.variationDialogOpen}
					onOpenChange={data.setVariationDialogOpen}
					jobId={data.job.id}
					jobTitle={data.job.title}
					requesterId={profile.id}
					otherPartyId={data.acceptedBid.subcontractor_id}
					currentTotal={
						data.acceptedBid.amount + (data.job.variation_total || 0)
					}
					milestones={data.milestones.map((m) => ({
						id: m.id,
						title: m.title,
						amount: m.amount,
						order_index: m.order_index,
					}))}
					onSuccess={data.fetchJobDetails}
				/>
			)}

			{data.acceptedBid && profile && (
				<MilestoneDisputeDialog
					milestone={data.milestoneToDispute}
					open={data.milestoneDisputeDialogOpen}
					onOpenChange={data.handleMilestoneDisputeDialogOpenChange}
					jobId={data.job.id}
					jobTitle={data.job.title}
					reporterId={profile.id}
					reportedPartyId={data.acceptedBid.subcontractor_id}
					reportedPartyName={
						data.acceptedBid.subcontractor.full_name ??
						data.acceptedBid.subcontractor.company_name ??
						"Subcontractor"
					}
					onSuccess={data.handleMilestoneDisputeSuccess}
				/>
			)}

			<TenderComparisonDialog
				open={data.compareDialogOpen}
				onOpenChange={data.setCompareDialogOpen}
				bids={data.bids}
				ratings={data.subcontractorRatings}
				insuranceRequired={data.job?.insurance_required ?? undefined}
			/>

			<AddPaymentMethodRequiredDialog
				open={data.paymentMethodRequiredOpen}
				onOpenChange={(open) => {
					data.setPaymentMethodRequiredOpen(open);
					if (!open) data.cancelPaymentMethodRequired();
				}}
				onSuccess={data.completePendingAcceptAfterPaymentMethodAdded}
				onCancel={data.cancelPaymentMethodRequired}
			/>

			<PendingReviewsRequiredDialog
				open={data.pendingReviewsRequiredOpen}
				onOpenChange={data.setPendingReviewsRequiredOpen}
			/>

			<TimeLogRejectDialog
				open={data.rejectDialogOpen}
				onOpenChange={data.setRejectDialogOpen}
				log={data.rejectingLog}
				onConfirm={data.handleRejectTimeLogConfirm}
				loading={data.processingTimeLog}
			/>

			{data.job && profile && (
				<InviteContactsDialog
					open={data.inviteDialogOpen}
					onOpenChange={data.setInviteDialogOpen}
					jobId={data.job.id}
					jobTitle={data.job.title}
					builderId={profile.id}
					onSuccess={data.fetchJobDetails}
				/>
			)}
		</>
	);
}

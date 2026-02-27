"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import MilestoneSetupDialog from "@/components/milestones/MilestoneSetupDialog";
import TenderComparisonDialog from "@/components/bids/TenderComparisonDialog";
import { RefundRequestsDialog } from "@/components/refunds/RefundRequestsDialog";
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
import { RefundConfirmDialog } from "./RefundConfirmDialog";
import { AddPaymentMethodRequiredDialog } from "@/components/stripe/AddPaymentMethodRequiredDialog";
import { TimeLogRejectDialog } from "@/components/time-tracking/TimeLogRejectDialog";
import JobDefectsSection from "@/components/defects/JobDefectsSection";
import ShareableLinkGenerator from "@/components/invites/ShareableLinkGenerator";
import InviteContactsDialog from "@/components/jobs/InviteContactsDialog";
import JobDepository from "@/components/jobs/JobDepository";
import JobDocumentsSection from "@/components/jobs/JobDocumentsSection";
import { Link2 } from "lucide-react";

export default function BuilderJobDetail() {
	const { id } = useParams<{ id: string }>();
	const router = useRouter();
	const { profile } = useAuth();
	const data = useBuilderJobDetail(id);
	const { entries: jobHistoryEntries, loading: jobHistoryLoading } =
		useJobHistory(id);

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
					jobId={id!}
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
							<TabsTrigger value="job-history" className="shrink-0">
								Job history
							</TabsTrigger>
						</TabsList>
					</div>
					<TabsContent value="overview" className="mt-4">
						<div className="grid min-w-0 gap-6 lg:grid-cols-3">
							<div className="min-w-0 space-y-6 lg:col-span-2">
								<JobOverviewCard job={data.job} />

								{(data.job.status === "in_progress" ||
									data.job.status === "completed") && (
									<JobDefectsSection jobId={data.job.id} />
								)}

								<MilestonesSection
									job={data.job}
									acceptedBid={data.acceptedBid}
									milestones={data.milestones}
									onApprove={data.handleApproveMilestone}
									onDispute={data.handleDisputeMilestone}
									onPay={data.handlePayMilestone}
									onRefund={data.handleRefundMilestone}
									loading={data.processingMilestone}
								/>

								<HourlyJobSection
									job={data.job}
									acceptedBid={data.acceptedBid}
									timeLogs={data.timeLogs}
									completionRequest={data.completionRequest}
									approvingCompletion={data.approvingCompletion}
									hourlyPaymentIntent={data.hourlyPaymentIntent}
									payingHourly={data.payingHourly}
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

								{/* Review Prompt - Show when job is completed */}
								{data.job.status === "completed" && data.acceptedBid && (
									<ReviewPromptCard
										jobId={data.job.id}
										jobTitle={data.job.title}
										otherPartyName={data.acceptedBid.subcontractor.full_name}
										userType="builder"
										hasSubmittedReview={!!data.myReview}
										isReviewVisible={data.myReview?.is_visible ?? false}
										otherPartySubmitted={!!data.otherReview}
									/>
								)}

								{/* Escalation Banner - Show for in-progress jobs */}
								{data.job.status === "in_progress" && data.acceptedBid && (
									<EscalationBanner issueType="dispute" />
								)}

								{/* Stripe (cardholder) payment disputes */}
								<StripeDisputesCard jobId={id!} role="builder" />

								<SiteVisitsSection
									siteVisits={data.siteVisits}
									onAccept={data.handleAcceptSiteVisit}
									onReject={data.handleRejectSiteVisit}
									processingSiteVisit={data.processingSiteVisit}
								/>
							</div>

							<div className="min-w-0 space-y-6">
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
									jobId={id!}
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
					<TabsContent value="job-history" className="mt-4">
						<JobHistoryTabContent
							pendingRefundRequestsCount={data.pendingRefundRequestsCount}
							onOpenRefundRequests={() =>
								data.setRefundRequestsDialogOpen(true)
							}
							jobHistoryEntries={jobHistoryEntries}
							jobHistoryLoading={jobHistoryLoading}
						/>
					</TabsContent>
				</Tabs>
			</div>

			{data.selectedBid && (
				<MilestoneSetupDialog
					open={data.milestoneDialogOpen}
					onOpenChange={(open) => {
						data.setMilestoneDialogOpen(open);
						if (!open) data.setSelectedBid(null);
					}}
					totalAmount={data.selectedBid.amount}
					onConfirm={data.handleCreateMilestones}
					subcontractorName={data.selectedBid.subcontractor.full_name}
				/>
			)}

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

			<TenderComparisonDialog
				open={data.compareDialogOpen}
				onOpenChange={data.setCompareDialogOpen}
				bids={data.bids}
				ratings={data.subcontractorRatings}
				insuranceRequired={data.job?.insurance_required ?? undefined}
			/>

			{data.job && (
				<RefundRequestsDialog
					jobId={data.job.id}
					open={data.refundRequestsDialogOpen}
					onOpenChange={data.setRefundRequestsDialogOpen}
					onSuccess={() => {
						data.fetchPendingRefundRequests();
						data.fetchJobDetails();
					}}
				/>
			)}

			<RefundConfirmDialog
				refundConfirm={data.refundConfirm}
				onClose={() => data.setRefundConfirm(null)}
				refunding={data.refunding}
				onConfirm={data.confirmRefund}
				setRefundAmount={data.setRefundAmount}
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

/**
 * Shared prop types for subcontractor job detail page components.
 * Keeps component props in sync with useSubcontractorJobDetail return shape.
 */

import type { Job } from "@/lib/types";
import type { PricingType } from "@/lib/types";
import type { MaterialItem } from "@/lib/time-log-types";
import type { ExistingBid } from "./useSubcontractorJobDetail";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { ProposedMilestone } from "@/components/milestones/ProposedMilestonesForm";
import type { JobVariation } from "@/components/variations/VariationList";
import type { TimeLog } from "@/components/time-tracking/TimeLogList";
import type { SiteVisitRequest } from "@/components/site-visits/SiteVisitStatus";
import type { DisputeDetails } from "@/components/disputes/DisputeStatusCard";
import type { PayoutSummaryBreakdownItem } from "@/components/ui/payout-summary";
import type { Database } from "@/integrations/supabase/types";
import type { RateItem } from "@/components/bids/RateScheduleForm";

export type JobCompletionRequestRow =
	Database["public"]["Tables"]["job_completion_requests"]["Row"];

export interface SubcontractorJobOverviewCardProps {
	job: Job;
	signedImageUrls: string[];
}

export interface SubcontractorMilestonesCardProps {
	milestones: JobMilestone[];
	processingMilestone: boolean;
	onMarkComplete: (milestone: JobMilestone) => void;
}

export interface SubcontractorVariationsCardProps {
	job: Job;
	variations: JobVariation[];
	existingBid: ExistingBid | null;
	profile: { id: string } | null;
	onRequestVariation: () => void;
	onRefresh: () => Promise<void>;
}

export interface SubcontractorTimeLogsSectionProps {
	job: Job;
	existingBid: ExistingBid | null;
	timeLogs: TimeLog[];
	completionRequest: JobCompletionRequestRow | null;
	requestingCompletion: boolean;
	showCompletionConfirm: boolean;
	setShowCompletionConfirm: (open: boolean) => void;
	onRequestCompletion: () => Promise<void>;
	onSubmitTimeLog: (data: {
		hours_worked: number;
		workers_count: number;
		work_date: Date;
		description: string;
		timesheet_file?: File;
		total_amount?: number;
		worker_details?: { id: string; rate: string; hours: string }[];
		material_items?: MaterialItem[];
		materials_margin_applied?: number;
		receipt_files?: File[];
	}) => Promise<void>;
	submittingTimeLog: boolean;
}

export interface SubcontractorSiteVisitSectionProps {
	jobStatus: string;
	siteVisitRequest: SiteVisitRequest | null;
	onEdit: () => void;
	onCancel: () => void;
}

export interface SubcontractorPostedByCardProps {
	job: Job;
	builderRating: { avgRating: number | null; totalReviews: number };
	onMessageBuilder: (builderId: string) => Promise<void>;
}

export interface SubcontractorDocumentsTabContentProps {
	bidAccepted: boolean;
	job: Job | null;
	onRefresh: () => Promise<void>;
}

export interface SubcontractorJobHistoryTabContentProps {
	job: Job | null;
	jobHistoryEntries: Array<unknown>;
	jobHistoryLoading: boolean;
	onSuccess: () => Promise<void>;
	onOpenRefundRequest: () => void;
}

export interface SubcontractorBidCardProps {
	job: Job;
	existingBid: ExistingBid | null;
	bidAccepted: boolean;
	milestones: JobMilestone[];
	// Form state
	bidAmount: string;
	setBidAmount: (v: string) => void;
	bidMessage: string;
	setBidMessage: (v: string) => void;
	inclusions: string;
	setInclusions: (v: string) => void;
	exclusions: string;
	setExclusions: (v: string) => void;
	estimatedDays: string;
	setEstimatedDays: (v: string) => void;
	pricingType: PricingType;
	setPricingType: (v: PricingType) => void;
	hourlyRate: string;
	setHourlyRate: (v: string) => void;
	estimatedHours: string;
	setEstimatedHours: (v: string) => void;
	estimatedWorkers: string;
	setEstimatedWorkers: (v: string) => void;
	durationType: "hours" | "days" | "weeks";
	setDurationType: (v: "hours" | "days" | "weeks") => void;
	marginPercent: string;
	setMarginPercent: (v: string) => void;
	rateItems: RateItem[];
	setRateItems: (v: RateItem[]) => void;
	scheduleOfRatesTotal?: number;
	isGstInclusive: boolean;
	setIsGstInclusive: (v: boolean) => void;
	quoteValidityDays: string;
	setQuoteValidityDays: (v: string) => void;
	isGstRegistered: boolean;
	bidInsurancePL: boolean;
	setBidInsurancePL: (v: boolean) => void;
	bidInsuranceWC: boolean;
	setBidInsuranceWC: (v: boolean) => void;
	insuranceDetails: {
		plPolicyNumber: string | null;
		plExpiry: string | null;
		plUrl: string | null;
		wcPolicyNumber: string | null;
		wcExpiry: string | null;
		wcUrl: string | null;
		piHeld: boolean;
		piPolicyNumber: string | null;
		piExpiry: string | null;
		piUrl: string | null;
	};
	insuranceWarrantyAccepted: boolean;
	setInsuranceWarrantyAccepted: (v: boolean) => void;
	hasExpiredInsurance: boolean;
	proposedMilestones: ProposedMilestone[];
	setProposedMilestones: (v: ProposedMilestone[]) => void;
	swmsFile: File | null;
	setSwmsFile: (v: File | null) => void;
	swmsUrl: string | null;
	setSwmsUrl: (v: string | null) => void;
	// Computed
	bidAmountNum: number;
	hourlyRateNum: number;
	estimatedHoursNum: number;
	estimatedWorkersNum: number;
	totalEstimatedHours: number;
	totalEstimatedAmount: number;
	commissionRule: { discountApplied: boolean; reason: string; finalRate: number; baseRate: number };
	completedJobsWithBuilder: number;
	payoutBreakdownItems: PayoutSummaryBreakdownItem[];
	payoutBuilderPaysIncGst: number;
	payoutFeeIncGst: number;
	payoutYouGetPaidNet: number;
	// Dialogs
	showBidConfirmDialog: boolean;
	setShowBidConfirmDialog: (v: boolean) => void;
	showScopeSkipDialog: boolean;
	setShowScopeSkipDialog: (v: boolean) => void;
	// Contract preview & terms
	previewingContract: boolean;
	hasPreviewedContract: boolean;
	termsAccepted: boolean;
	setTermsAccepted: (v: boolean) => void;
	handlePreviewContract: () => void;
	// Handlers
	formatCurrency: (amount: number) => string;
	handleBidFormSubmit: (e: React.FormEvent) => void;
	handleSubmitBid: () => void;
	handleWithdrawBid: () => void;
	submitting: boolean;
}

export interface SubcontractorJobDialogsProps {
	job: Job | null;
	profile: { id: string } | null;
	existingBid: ExistingBid | null;
	milestones: JobMilestone[];
	// Site visit
	siteVisitDialogOpen: boolean;
	setSiteVisitDialogOpen: (v: boolean) => void;
	handleSubmitSiteVisit: (
		dates: Date[],
		notes: string,
		timeSlots?: Record<string, string>,
	) => Promise<void>;
	submittingSiteVisit: boolean;
	siteVisitRequest: SiteVisitRequest | null;
	jobTitle: string;
	jobLocation: string;
	// Milestone complete
	milestoneToComplete: JobMilestone | null;
	showMilestoneCompleteDialog: boolean;
	setShowMilestoneCompleteDialog: (v: boolean) => void;
	handleMarkMilestoneComplete: (
		milestone: JobMilestone,
		photoUrls: string[],
	) => Promise<void>;
	// Refund
	refundRequestDialogOpen: boolean;
	setRefundRequestDialogOpen: (v: boolean) => void;
	onRefundSuccess: () => Promise<void>;
	// Dispute
	disputeResponseDialogOpen: boolean;
	selectedDispute: DisputeDetails | null;
	closeDisputeResponseDialog: (open: boolean) => void;
	onDisputeResponseSuccess: () => void;
	// Variation
	variationDialogOpen: boolean;
	setVariationDialogOpen: (v: boolean) => void;
	variationCurrentTotal: number;
	onVariationSuccess: () => Promise<void>;
}

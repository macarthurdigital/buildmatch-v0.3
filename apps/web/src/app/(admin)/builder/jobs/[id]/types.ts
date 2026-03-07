import type { Bid, Job, JobHistoryEntry, Profile, Review, SubcontractorProfile } from "@/lib/types";
import type { BidMilestone } from "@/components/milestones/ProposedMilestonesList";
import type { SiteVisitRequest } from "@/components/site-visits/SiteVisitStatus";
import type { BidRateItem } from "@/lib/types";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { TimeLog } from "@/components/time-tracking/TimeLogList";
import type { JobVariation } from "@/components/variations/VariationList";

export type BidWithSubcontractor = Bid & {
	subcontractor: Profile & {
		subcontractor_profile?: (SubcontractorProfile & {
			is_gst_registered?: boolean;
		})[];
	};
	pricing_type?: string;
	hourly_rate?: number;
	estimated_hours?: number;
	is_gst_inclusive?: boolean;
	margin_percent?: number | null;
	bid_rate_items?: BidRateItem[];
	bid_milestones?: BidMilestone[];
};

export type SiteVisitWithSubcontractor = SiteVisitRequest & {
	subcontractor?: {
		id: string;
		full_name: string;
		company_name: string | null;
	};
};

/**
 * Optional initial data passed from the server page to the client component.
 * When provided, the hook hydrates state from this data and skips the initial
 * client-side fetch, enabling server-side data loading and caching.
 *
 * All fields are optional so that partial server payloads are valid.
 */
export type BuilderJobDetailInitialData = {
	job?: Job | null;
	bids?: BidWithSubcontractor[];
	milestones?: JobMilestone[];
	siteVisits?: SiteVisitWithSubcontractor[];
	timeLogs?: TimeLog[];
	completionRequest?: unknown | null;
	hourlyPaymentIntent?: {
		id: string;
		stripe_payment_intent_id: string;
		status: string;
		amount: number;
		updated_at: string;
	} | null;
	refundableRemainingByStripePiId?: Record<string, number>;
	myReview?: Review | null;
	otherReview?: Review | null;
	variations?: JobVariation[];
	/** Ratings keyed by subcontractor profile id */
	subcontractorRatings?: Record<string, { avgRating: number; totalReviews: number }>;
	/** Count of pending refund requests for the job */
	pendingRefundRequestsCount?: number;
	/** Pre-computed chronological activity timeline for the job */
	jobHistoryEntries?: JobHistoryEntry[];
};

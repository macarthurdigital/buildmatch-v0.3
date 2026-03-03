import type { Bid, Profile, SubcontractorProfile } from "@/lib/types";
import type { BidMilestone } from "@/components/milestones/ProposedMilestonesList";
import type { SiteVisitRequest } from "@/components/site-visits/SiteVisitStatus";
import type { BidRateItem } from "@/lib/types";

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

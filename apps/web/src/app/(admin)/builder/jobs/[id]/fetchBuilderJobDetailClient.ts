/**
 * Client-side fetcher for builder job detail.
 *
 * Used as the TanStack Query queryFn in useBuilderJobDetail. Returns the same
 * BuilderJobDetailInitialData shape as the server fetchBuilderJobDetail so the
 * client cache and server cache payloads are interchangeable.
 *
 * No React hooks — safe to call from a queryFn.
 */
import { supabase } from "@/integrations/supabase/client";
import { fetchProfileRatings } from "@/hooks/useProfileRating";
import { buildJobHistoryEntries } from "@/lib/job-history/buildJobHistoryEntries";
import type { Job, Review } from "@/lib/types";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { TimeLog } from "@/components/time-tracking/TimeLogList";
import type { JobVariation } from "@/components/variations/VariationList";
import type {
	BidWithSubcontractor,
	BuilderJobDetailInitialData,
	SiteVisitWithSubcontractor,
} from "./types";

type PaymentIntentRow = {
	id: string;
	stripe_payment_intent_id: string;
	status: string;
	amount: number;
	milestone_id: string | null;
	updated_at: string;
};

type RefundFullRow = {
	id: string;
	payment_intent_id: string;
	amount: number;
	created_at: string;
};

type RefundRequestRow = {
	id: string;
	created_at: string;
	responded_at: string | null;
	status: string;
	amount_dollars: number;
	payment_intent_id: string;
};

export async function fetchBuilderJobDetailClient(
	jobId: string,
	profileId: string,
): Promise<BuilderJobDetailInitialData> {
	const [
		{ data: jobData },
		{ data: bidsData },
		{ data: milestonesData },
		{ data: visitsData },
		{ data: timeLogsData },
		{ data: completionData },
		{ data: allPis },
		{ data: reviewsData },
		{ data: variationsData },
	] = await Promise.all([
		supabase.from("jobs").select("*").eq("id", jobId).maybeSingle(),

		// SECURITY: Only select public-safe fields from subcontractor profiles.
		// Do NOT select: email, phone, abn, referred_by.
		supabase
			.from("bids")
			.select(
				"*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, role, subcontractor_profile:subcontractor_profiles(id, trades, years_experience, hourly_rate, bio, service_areas, is_gst_registered)), bid_milestones(*), bid_rate_items(*)",
			)
			.eq("job_id", jobId)
			.order("created_at", { ascending: false }),

		supabase
			.from("job_milestones")
			.select("*")
			.eq("job_id", jobId)
			.order("order_index", { ascending: true }),

		supabase
			.from("site_visit_requests")
			.select(
				"*, subcontractor:profiles!site_visit_requests_subcontractor_id_fkey(id, full_name, company_name)",
			)
			.eq("job_id", jobId)
			.order("created_at", { ascending: false }),

		supabase
			.from("time_logs")
			.select("*")
			.eq("job_id", jobId)
			.order("work_date", { ascending: false })
			.limit(2000),

		supabase
			.from("job_completion_requests")
			.select("*")
			.eq("job_id", jobId)
			.maybeSingle(),

		(supabase as any)
			.from("payment_intents")
			.select("id, stripe_payment_intent_id, status, amount, milestone_id, updated_at")
			.eq("job_id", jobId),

		supabase.from("reviews").select("*").eq("job_id", jobId),

		supabase
			.from("job_variations")
			.select(
				"*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)",
			)
			.eq("job_id", jobId)
			.order("created_at", { ascending: false }),
	]);

	const piList = (allPis ?? []) as PaymentIntentRow[];
	const piIds = piList.map((p) => p.id);
	const subcontractorIds = (bidsData ?? []).map((b: any) => b.subcontractor_id as string);

	const [refundsResult, refundRequestsResult, ratingsMap] = await Promise.all([
		piIds.length > 0
			? (supabase as any)
					.from("refunds")
					.select("id, payment_intent_id, amount, created_at")
					.in("payment_intent_id", piIds)
			: Promise.resolve({ data: [] }),

		(supabase as any)
			.from("refund_requests")
			.select("id, created_at, responded_at, status, amount_dollars, payment_intent_id")
			.eq("job_id", jobId),

		fetchProfileRatings(subcontractorIds),
	]);

	const refundsList = (refundsResult.data ?? []) as RefundFullRow[];
	const allRefundRequests = (refundRequestsResult.data ?? []) as RefundRequestRow[];

	// Derive hourly payment intent
	const hourlyRow = piList.find((p) => p.milestone_id == null) ?? null;
	const hourlyPaymentIntent = hourlyRow
		? {
				id: hourlyRow.id,
				stripe_payment_intent_id: hourlyRow.stripe_payment_intent_id,
				status: hourlyRow.status,
				amount: hourlyRow.amount,
				updated_at: hourlyRow.updated_at,
			}
		: null;

	// Compute refundable remaining amounts
	const refundableRemainingByStripePiId: Record<string, number> = {};
	for (const pi of piList) {
		const originalDollars = Number(pi.amount) / 100;
		const totalRefunded = refundsList
			.filter((r) => r.payment_intent_id === pi.id)
			.reduce((s, r) => s + Number(r.amount), 0);
		refundableRemainingByStripePiId[pi.stripe_payment_intent_id] = Math.max(
			0,
			originalDollars - totalRefunded,
		);
	}

	// Aggregate subcontractor ratings from fetchProfileRatings (returns a Map)
	const subcontractorRatings: Record<string, { avgRating: number; totalReviews: number }> = {};
	for (const [id, rating] of ratingsMap.entries()) {
		subcontractorRatings[id] = rating;
	}

	const pendingRefundRequestsCount = allRefundRequests.filter((r) => r.status === "pending").length;

	// Split reviews
	const reviews = reviewsData ?? [];
	const myReview = (reviews.find((r: any) => r.reviewer_id === profileId) as Review) ?? null;
	const otherReview = (reviews.find((r: any) => r.reviewee_id === profileId) as Review) ?? null;

	// Build job history entries
	const nameBySubcontractorId = new Map<string, string>(
		(bidsData ?? []).map((b: any) => [
			b.subcontractor_id as string,
			(b.subcontractor?.full_name as string) ?? "Subcontractor",
		]),
	);

	const milestonesForHistory = (milestonesData ?? []) as {
		id: string;
		title: string;
		created_at: string;
		updated_at: string;
		status: string;
		requested_at: string | null;
		paid_at: string | null;
	}[];

	const historyPis = piList.filter((p) =>
		["succeeded", "partially_refunded", "refunded"].includes(p.status),
	);

	const jobHistoryEntries = buildJobHistoryEntries({
		jobCreatedAt: (jobData as any)?.created_at ?? null,
		bids: (bidsData ?? []).map((b: any) => ({
			id: b.id,
			created_at: b.created_at,
			updated_at: b.updated_at,
			status: b.status,
			subcontractor_id: b.subcontractor_id,
		})),
		milestones: milestonesForHistory,
		siteVisits: (visitsData ?? []).map((v: any) => ({
			id: v.id,
			created_at: v.created_at,
			updated_at: v.updated_at,
			status: v.status,
		})),
		variations: (variationsData ?? []).map((v: any) => ({
			id: v.id,
			title: v.title,
			created_at: v.created_at,
			updated_at: v.updated_at,
			status: v.status,
		})),
		completion: completionData
			? {
					id: (completionData as any).id,
					created_at: (completionData as any).created_at,
					updated_at: (completionData as any).updated_at,
					approved_at: (completionData as any).approved_at ?? null,
					status: (completionData as any).status,
				}
			: null,
		timeLogs: (timeLogsData ?? []).map((t: any) => ({
			id: t.id,
			created_at: t.created_at,
			approved_at: t.approved_at ?? null,
			status: t.status,
		})),
		paymentIntents: historyPis.map((p) => ({
			id: p.id,
			milestone_id: p.milestone_id,
			amount: p.amount,
			updated_at: p.updated_at,
		})),
		refundRequests: allRefundRequests,
		refunds: refundsList,
		nameBySubcontractorId,
	});

	return {
		job: jobData as unknown as Job | null,
		bids: (bidsData ?? []) as unknown as BidWithSubcontractor[],
		milestones: (milestonesData ?? []) as JobMilestone[],
		siteVisits: (visitsData ?? []) as unknown as SiteVisitWithSubcontractor[],
		timeLogs: (timeLogsData ?? []) as TimeLog[],
		completionRequest: completionData ?? null,
		hourlyPaymentIntent,
		refundableRemainingByStripePiId,
		myReview,
		otherReview,
		variations: (variationsData ?? []) as JobVariation[],
		subcontractorRatings,
		pendingRefundRequestsCount,
		jobHistoryEntries,
	};
}

import { unstable_cache } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import { BUILDER_JOB_DETAIL_CACHE } from "./cacheConfig";
import { buildJobHistoryEntries } from "@/lib/job-history/buildJobHistoryEntries";
import type { Job, Review } from "@/lib/types";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { TimeLog } from "@/components/time-tracking/TimeLogList";
import type { JobVariation } from "@/components/variations/VariationList";
import type {
	BuilderJobDetailInitialData,
	BidWithSubcontractor,
	SiteVisitWithSubcontractor,
} from "./types";

type SupabaseServerClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;

type PaymentIntentRow = {
	id: string;
	stripe_payment_intent_id: string;
	status: string;
	amount: number;
	milestone_id: string | null;
	updated_at: string;
};

type RefundRow = {
	payment_intent_id: string;
	amount: number;
};

/**
 * Fetches all builder job detail data from Supabase using the server client.
 * Mirrors the queries in useBuilderJobDetail.fetchJobDetails so the hook can
 * hydrate from this payload and skip the initial client-side fetch.
 *
 * Uses the server (anon + cookie) client so RLS applies; the caller must verify
 * that the job belongs to profileId before rendering sensitive data.
 *
 * Subcontractor ratings are intentionally omitted — they are not part of
 * BuilderJobDetailInitialData and are backfilled by the client on first refetch.
 */
export async function fetchBuilderJobDetail(
	supabase: SupabaseServerClient,
	jobId: string,
	profileId: string,
): Promise<BuilderJobDetailInitialData> {
	// Run independent queries in parallel for faster response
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
			.order("work_date", { ascending: false }),

		supabase
			.from("job_completion_requests")
			.select("*")
			.eq("job_id", jobId)
			.maybeSingle(),

		(supabase as any)
			.from("payment_intents")
			.select(
				"id, stripe_payment_intent_id, status, amount, milestone_id, updated_at",
			)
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

	// Derive hourly payment intent and refundable remaining amounts
	const piList = (allPis ?? []) as PaymentIntentRow[];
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

	const piIds = piList.map((p) => p.id);
	const refundableRemainingByStripePiId: Record<string, number> = {};

	type RefundFullRow = RefundRow & { id: string; created_at: string };
	let refundsList: RefundFullRow[] = [];

	// Run post-batch queries in parallel: refunds (for remaining calc + history),
	// refund_requests (count + history), and subcontractor ratings.
	const subcontractorIds = (bidsData ?? []).map((b: any) => b.subcontractor_id as string);

	const [refundsResult, refundRequestsResult, ratingsResult] = await Promise.all([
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

		subcontractorIds.length > 0
			? supabase
					.from("reviews")
					.select("reviewee_id, rating")
					.in("reviewee_id", subcontractorIds)
					.eq("is_visible", true)
			: Promise.resolve({ data: [] }),
	]);

	refundsList = (refundsResult.data ?? []) as RefundFullRow[];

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

	// Aggregate subcontractor ratings
	const subcontractorRatings: Record<string, { avgRating: number; totalReviews: number }> = {};
	if (ratingsResult.data && ratingsResult.data.length > 0) {
		const grouped: Record<string, number[]> = {};
		for (const r of ratingsResult.data as { reviewee_id: string; rating: number }[]) {
			if (!grouped[r.reviewee_id]) grouped[r.reviewee_id] = [];
			grouped[r.reviewee_id].push(r.rating);
		}
		for (const [id, ratings] of Object.entries(grouped)) {
			const avg = ratings.reduce((s, v) => s + v, 0) / ratings.length;
			subcontractorRatings[id] = {
				avgRating: Math.round(avg * 10) / 10,
				totalReviews: ratings.length,
			};
		}
	}

	// Pending refund requests count (from the same query result)
	const allRefundRequests = (refundRequestsResult.data ?? []) as {
		id: string;
		created_at: string;
		responded_at: string | null;
		status: string;
		amount_dollars: number;
		payment_intent_id: string;
	}[];
	const pendingRefundRequestsCount = allRefundRequests.filter((r) => r.status === "pending").length;

	// Split reviews into mine vs other
	const reviews = reviewsData ?? [];
	const myReview = (reviews.find((r: any) => r.reviewer_id === profileId) as Review) ?? null;
	const otherReview = (reviews.find((r: any) => r.reviewee_id === profileId) as Review) ?? null;

	// Build job history entries on the server using the shared pure function.
	// Build subcontractor name map from the embedded relation on bids.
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

	// Only include paid/refunded payment intents in the history timeline.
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
		refunds: refundsList.map((r) => ({
			id: r.id,
			payment_intent_id: r.payment_intent_id,
			amount: r.amount,
			created_at: r.created_at,
		})),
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

/**
 * Returns cached builder job detail data using Next.js unstable_cache.
 * Cache key is per-job and revalidates every 60 seconds.
 *
 * If the cache throws (e.g. serverless cold-start, cookie/session edge case on
 * staging), falls back to a direct uncached fetch before returning null, so the
 * client does not have to run the full sequential fetchJobDetails waterfall.
 * Returns null only when both the cached and direct fetches fail.
 */
export async function getCachedBuilderJobDetail(
	jobId: string,
	profileId: string,
): Promise<BuilderJobDetailInitialData | null> {
	const cached = unstable_cache(
		async () => {
			logger.debug("[getCachedBuilderJobDetail] cache miss, fetching", {
				jobId,
				profileId,
			});
			const supabase = await createServerSupabaseClient();
			return fetchBuilderJobDetail(supabase, jobId, profileId);
		},
		[BUILDER_JOB_DETAIL_CACHE.keyPrefix, jobId],
		{
			revalidate: BUILDER_JOB_DETAIL_CACHE.revalidateSeconds,
			tags: BUILDER_JOB_DETAIL_CACHE.tags(jobId),
		},
	);

	try {
		const result = await cached();
		logger.debug("[getCachedBuilderJobDetail] result", {
			jobId,
			hasData: result?.job != null,
			bidsCount: result?.bids?.length ?? 0,
		});
		return result;
	} catch (cacheErr) {
		logger.debug("[getCachedBuilderJobDetail] cache error, trying direct fetch", {
			jobId,
			error: cacheErr instanceof Error ? cacheErr.message : String(cacheErr),
		});
		try {
			const supabase = await createServerSupabaseClient();
			const result = await fetchBuilderJobDetail(supabase, jobId, profileId);
			logger.debug("[getCachedBuilderJobDetail] direct fetch succeeded", {
				jobId,
				hasData: result?.job != null,
			});
			return result;
		} catch (directErr) {
			logger.debug("[getCachedBuilderJobDetail] direct fetch also failed, returning null", {
				jobId,
				error: directErr instanceof Error ? directErr.message : String(directErr),
			});
			return null;
		}
	}
}

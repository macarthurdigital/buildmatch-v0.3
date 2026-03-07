import { unstable_cache } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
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

	if (piIds.length > 0) {
		const { data: refundsData } = await (supabase as any)
			.from("refunds")
			.select("payment_intent_id, amount")
			.in("payment_intent_id", piIds);

		const refundsList = (refundsData ?? []) as RefundRow[];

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
	}

	// Split reviews into mine vs other
	const reviews = reviewsData ?? [];
	const myReview = (reviews.find((r: any) => r.reviewer_id === profileId) as Review) ?? null;
	const otherReview = (reviews.find((r: any) => r.reviewee_id === profileId) as Review) ?? null;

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
	};
}

/**
 * Returns cached builder job detail data using Next.js unstable_cache.
 * Cache key is per-job and revalidates every 60 seconds.
 * Returns null on error so the caller can fall back to the client fetch.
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
		["builder-job-detail", jobId],
		{ revalidate: 60, tags: [`builder-job-detail-${jobId}`] },
	);

	try {
		const result = await cached();
		const hasJob = result?.job != null;
		logger.debug("[getCachedBuilderJobDetail] result", {
			jobId,
			hasData: hasJob,
			bidsCount: result?.bids?.length ?? 0,
		});
		return result;
	} catch (err) {
		logger.debug("[getCachedBuilderJobDetail] error, returning null", {
			jobId,
			error: err instanceof Error ? err.message : String(err),
		});
		// If Supabase is unavailable or returns an error, fall back to client fetch.
		return null;
	}
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useJobRealtimeUpdates } from "@/hooks/useJobRealtimeUpdates";
import { fetchProfileRatings } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	canCapturePaymentIntent,
	canRefundPaymentIntent,
	canShowPayForPayment,
	getHourlyPaymentDisplayState,
	isTerminalStatus,
} from "@/lib/stripe/payment-intents";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import { getBidTotalAmount } from "@/lib/bid-utils";
import type {
	Job,
	Review,
} from "@/lib/types";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { TimeLog } from "@/components/time-tracking/TimeLogList";
import type { JobVariation } from "@/components/variations/VariationList";
import type {
	BidWithSubcontractor,
	BuilderJobDetailInitialData,
	SiteVisitWithSubcontractor,
} from "./types";
import { toDateKey } from "@/components/site-visits/utils";

/** Fire-and-forget: trigger contract PDF generation after bid accept. */
async function triggerContractGenerationAfterAccept(
	jobId: string,
	bidId: string,
	getSessionToken: () => Promise<string | null>,
): Promise<void> {
	const token = await getSessionToken();
	if (!token) return;
	let acceptanceIp = "";
	try {
		const r = await fetch("https://api.ipify.org?format=json");
		const d = await r.json();
		acceptanceIp = (d as { ip?: string }).ip ?? "";
	} catch {
		/* best-effort */
	}
	const res = await fetch(`/api/jobs/${jobId}/contract`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${token}`,
		},
		body: JSON.stringify({
			bid_id: bidId,
			acceptance_ip_address: acceptanceIp || undefined,
		}),
	});
	if (!res.ok) {
		const err = await res.json().catch(() => ({}));
		logger.error(
			"Contract PDF generation failed",
			(err as { error?: string })?.error ?? res.statusText,
		);
	}
}

export function useBuilderJobDetail(
	id: string | undefined,
	options?: { initialData?: BuilderJobDetailInitialData | null },
) {
	const initialData = options?.initialData ?? null;
	const { profile } = useAuth();
	const [job, setJob] = useState<Job | null>(initialData?.job ?? null);
	const [bids, setBids] = useState<BidWithSubcontractor[]>(initialData?.bids ?? []);
	const [milestones, setMilestones] = useState<JobMilestone[]>(initialData?.milestones ?? []);
	const [siteVisits, setSiteVisits] = useState<SiteVisitWithSubcontractor[]>(
		initialData?.siteVisits ?? [],
	);
	const [timeLogs, setTimeLogs] = useState<TimeLog[]>(initialData?.timeLogs ?? []);
	const [completionRequest, setCompletionRequest] = useState<any | null>(initialData?.completionRequest ?? null);
	const [approvingCompletion, setApprovingCompletion] = useState(false);
	const [subcontractorRatings, setSubcontractorRatings] = useState<
		Map<string, { avgRating: number; totalReviews: number }>
	>(() =>
		initialData?.subcontractorRatings
			? new Map(Object.entries(initialData.subcontractorRatings))
			: new Map(),
	);
	const [loading, setLoading] = useState(initialData == null);
	const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
	const [processingMilestone, setProcessingMilestone] = useState(false);
	const [processingMilestoneId, setProcessingMilestoneId] = useState<string | null>(null);
	const [milestonePaymentError, setMilestonePaymentError] = useState<{ id: string; message: string } | null>(null);
	const [processingSiteVisit, setProcessingSiteVisit] = useState(false);
	const [processingTimeLog, setProcessingTimeLog] = useState(false);
	const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
	const [rejectingLog, setRejectingLog] = useState<TimeLog | null>(null);
	const [myReview, setMyReview] = useState<Review | null>(initialData?.myReview ?? null);
	const [otherReview, setOtherReview] = useState<Review | null>(initialData?.otherReview ?? null);
	const [variations, setVariations] = useState<JobVariation[]>(initialData?.variations ?? []);
	const [variationDialogOpen, setVariationDialogOpen] = useState(false);
	const [compareDialogOpen, setCompareDialogOpen] = useState(false);
	const [hourlyPaymentIntent, setHourlyPaymentIntent] = useState<{
		id: string;
		stripe_payment_intent_id: string;
		status: string;
		amount: number;
		updated_at: string;
	} | null>(initialData?.hourlyPaymentIntent ?? null);
	const [payingHourly, setPayingHourly] = useState(false);
	const [hourlyPaymentError, setHourlyPaymentError] = useState<string | null>(null);
	const [refundConfirm, setRefundConfirm] = useState<{
		stripePaymentIntentId: string;
		amount: number;
		label: string;
		refundAmount: number;
	} | null>(null);
	const [refunding, setRefunding] = useState(false);
	const [refundableRemainingByStripePiId, setRefundableRemainingByStripePiId] =
		useState<Record<string, number>>(initialData?.refundableRemainingByStripePiId ?? {});
	const [pendingRefundRequestsCount, setPendingRefundRequestsCount] =
		useState(initialData?.pendingRefundRequestsCount ?? 0);
	const [refundRequestsDialogOpen, setRefundRequestsDialogOpen] =
		useState(false);
	const [paymentMethodRequiredOpen, setPaymentMethodRequiredOpen] =
		useState(false);
	const [pendingAcceptBid, setPendingAcceptBid] =
		useState<BidWithSubcontractor | null>(null);
	const [pendingReviewsRequiredOpen, setPendingReviewsRequiredOpen] =
		useState(false);

	const fetchJobDetails = useCallback(async () => {
		if (!id) return;
		try {
			// Run all independent queries in parallel to avoid sequential waterfall.
			// SECURITY: Only select public-safe fields from subcontractor profiles.
			// Do NOT select: email, phone, abn, referred_by (sensitive fields).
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
				supabase.from("jobs").select("*").eq("id", id).maybeSingle(),

				supabase
					.from("bids")
					.select(
						"*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, role, subcontractor_profile:subcontractor_profiles(id, trades, years_experience, hourly_rate, bio, service_areas, is_gst_registered)), bid_milestones(*), bid_rate_items(*)",
					)
					.eq("job_id", id)
					.order("created_at", { ascending: false }),

				supabase
					.from("job_milestones")
					.select("*")
					.eq("job_id", id)
					.order("order_index", { ascending: true }),

				supabase
					.from("site_visit_requests")
					.select(
						"*, subcontractor:profiles!site_visit_requests_subcontractor_id_fkey(id, full_name, company_name)",
					)
					.eq("job_id", id)
					.order("created_at", { ascending: false }),

				supabase
					.from("time_logs")
					.select("*")
					.eq("job_id", id)
					.order("work_date", { ascending: false }),

				supabase
					.from("job_completion_requests")
					.select("*")
					.eq("job_id", id)
					.maybeSingle(),

				(supabase as any)
					.from("payment_intents")
					.select("id, stripe_payment_intent_id, status, amount, milestone_id, updated_at")
					.eq("job_id", id),

				supabase.from("reviews").select("*").eq("job_id", id),

				supabase
					.from("job_variations")
					.select(
						"*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)",
					)
					.eq("job_id", id)
					.order("created_at", { ascending: false }),
			]);

			// Derive payment intent data from the batch results.
			const piList = (allPis ?? []) as {
				id: string;
				stripe_payment_intent_id: string;
				status: string;
				amount: number;
				milestone_id: string | null;
				updated_at: string;
			}[];
			const piIds = piList.map((p) => p.id);
			const subcontractorIds = (bidsData ?? []).map((b: any) => b.subcontractor_id as string);

			// Run the two dependent queries in parallel: refunds (needs piIds) and
			// profile ratings (needs subcontractorIds from bids).
			const [refundsData, ratingsMap] = await Promise.all([
				piIds.length > 0
					? (supabase as any)
							.from("refunds")
							.select("payment_intent_id, amount")
							.in("payment_intent_id", piIds)
							.then((r: { data: unknown }) => r.data)
					: Promise.resolve([]),
				fetchProfileRatings(subcontractorIds),
			]);

			// Compute hourly payment intent.
			const hourlyRow = piList.find((p) => p.milestone_id == null) ?? null;

			// Compute refundable remaining amounts.
			const refundsList = (refundsData ?? []) as {
				payment_intent_id: string;
				amount: number;
			}[];
			const remainingByStripeId: Record<string, number> = {};
			for (const pi of piList) {
				const originalDollars = Number(pi.amount) / 100;
				const totalRefunded = refundsList
					.filter((r) => r.payment_intent_id === pi.id)
					.reduce((s, r) => s + Number(r.amount), 0);
				remainingByStripeId[pi.stripe_payment_intent_id] = Math.max(
					0,
					originalDollars - totalRefunded,
				);
			}

			// Split reviews into mine vs other.
			const myReviewResult = profile
				? (reviewsData ?? []).find((r: any) => r.reviewer_id === profile.id) ?? null
				: null;
			const otherReviewResult = profile
				? (reviewsData ?? []).find((r: any) => r.reviewee_id === profile.id) ?? null
				: null;

			// Apply all state updates together.
			if (jobData) setJob(jobData as unknown as Job);
			if (bidsData) setBids(bidsData as unknown as BidWithSubcontractor[]);
			if (milestonesData) setMilestones(milestonesData as JobMilestone[]);
			if (visitsData) setSiteVisits(visitsData as unknown as SiteVisitWithSubcontractor[]);
			if (timeLogsData) setTimeLogs(timeLogsData as TimeLog[]);
			setCompletionRequest(completionData || null);
			setHourlyPaymentIntent(
				hourlyRow
					? {
							id: hourlyRow.id,
							stripe_payment_intent_id: hourlyRow.stripe_payment_intent_id,
							status: hourlyRow.status,
							amount: hourlyRow.amount,
							updated_at: hourlyRow.updated_at,
						}
					: null,
			);
			setRefundableRemainingByStripePiId(remainingByStripeId);
			setSubcontractorRatings(ratingsMap);
			setMyReview((myReviewResult as Review) || null);
			setOtherReview((otherReviewResult as Review) || null);
			if (variationsData) setVariations(variationsData as JobVariation[]);
		} catch (error) {
			logger.error("Error fetching job:", error);
		} finally {
			setLoading(false);
		}
	}, [id, profile]);

	const fetchPendingRefundRequests = useCallback(async () => {
		if (!id) return;
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) return;
			const res = await fetch(
				`/api/jobs/${id}/refund-requests?status=pending`,
				{ headers: { Authorization: `Bearer ${session.access_token}` } },
			);
			if (!res.ok) return;
			const data = await res.json();
			setPendingRefundRequestsCount(data.refund_requests?.length ?? 0);
		} catch {
			// ignore
		}
	}, [id]);

	useEffect(() => {
		// Skip initial fetch when server provided initialData; refetches still work normally.
		if (initialData != null) return;
		if (id && profile) fetchJobDetails();
	}, [id, profile?.id, fetchJobDetails, initialData]);

	useJobRealtimeUpdates(id, fetchJobDetails, !loading && !!job);

	// When the milestone we're waiting on goes to "paid", clear the processing state.
	useEffect(() => {
		if (!processingMilestoneId) return;
		const m = milestones.find((m) => m.id === processingMilestoneId);
		if (m?.status === "paid") {
			setProcessingMilestoneId(null);
			setMilestonePaymentError(null);
		}
	}, [milestones, processingMilestoneId]);

	// When hourly payment_intent succeeds (via webhook + realtime), clear the processing state.
	useEffect(() => {
		if (!payingHourly) return;
		if (hourlyPaymentIntent?.status === "succeeded") {
			setPayingHourly(false);
			setHourlyPaymentError(null);
		}
	}, [hourlyPaymentIntent, payingHourly]);

	// If the hourly PI is in a non-terminal state, sync once from Stripe to recover
	// from missed webhooks. Guard with a ref so we only sync once per PI id.
	const syncedHourlyPiRef = useRef<string | null>(null);
	useEffect(() => {
		const piId = hourlyPaymentIntent?.stripe_payment_intent_id;
		const status = hourlyPaymentIntent?.status;
		if (!piId || !status) return;
		if (isTerminalStatus(status)) return;
		if (syncedHourlyPiRef.current === piId) return;
		syncedHourlyPiRef.current = piId;

		(async () => {
			try {
				const {
					data: { session },
				} = await supabase.auth.getSession();
				if (!session?.access_token) return;
				const res = await fetch(
					`/api/stripe/payment-intents/sync?stripe_payment_intent_id=${encodeURIComponent(piId)}`,
					{ headers: { Authorization: `Bearer ${session.access_token}` } },
				);
				if (res.ok) {
					const { status: syncedStatus } = await res.json();
					if (syncedStatus !== status) {
						fetchJobDetails();
					}
				}
			} catch (err) {
				logger.error("[useBuilderJobDetail] hourly PI sync failed:", err);
			}
		})();
	}, [hourlyPaymentIntent?.stripe_payment_intent_id, hourlyPaymentIntent?.status, fetchJobDetails]);

	useEffect(() => {
		// Skip initial fetch when server provided the count; refetches work normally.
		if (initialData?.pendingRefundRequestsCount != null) return;
		if (id && profile) fetchPendingRefundRequests();
	}, [id, profile?.id, fetchPendingRefundRequests, initialData?.pendingRefundRequestsCount]);

	/** Accept non-hourly bid and create job_milestones from subcontractor's proposed milestones. */
	const acceptBidWithProposedMilestones = useCallback(
		async (bid: BidWithSubcontractor) => {
			if (!id) return;
			const proposedMilestones = bid.bid_milestones ?? [];
			if (proposedMilestones.length === 0) return;
			try {
				const { data, error } = await supabase.rpc("accept_bid", {
					_bid_id: bid.id,
					_job_id: id,
				});
				if (error) throw error;
				const result = data as { success: boolean; error?: string };
				if (!result.success) {
					throw new Error(result.error || "Failed to accept bid");
				}

				const finalMilestones = proposedMilestones.map((m, i) => ({
					job_id: id,
					title: m.title,
					description: m.description ?? null,
					amount: m.amount,
					order_index: m.order_index ?? i,
					status: "pending",
				}));

				const { error: milestoneError } = await supabase
					.from("job_milestones")
					.insert(finalMilestones);
				if (milestoneError) throw milestoneError;

				triggerContractGenerationAfterAccept(
					id,
					bid.id,
					async () =>
						(await supabase.auth.getSession()).data.session?.access_token ??
						null,
				).catch(() => {});

				const subUserId = await getUserIdFromProfileId(bid.subcontractor_id);
				if (subUserId && job) {
					await createNotification({
						userId: subUserId,
						type: "bid_accepted",
						title: "Bid Accepted! 🎉",
						message: `Your bid for "${job.title}" has been accepted. Check the payment milestones.`,
						link: `/subcontractor/projects/${id}`,
						jobId: id,
					});
				}

				toast({
					title: "Bid Accepted",
					description: `Payment milestones created. ${finalMilestones.length} milestones set up.`,
				});
				fetchJobDetails();
			} catch (error: any) {
				logger.error("Error accepting bid:", error);
				const msg = error?.message ?? "";
				if (
					msg.includes("awaiting review") || msg.includes("leave a review")
				) {
					setPendingReviewsRequiredOpen(true);
				} else {
					toast({
						title: "Error",
						description: msg || "Something went wrong",
						variant: "destructive",
					});
				}
			}
		},
		[id, job, profile?.id, fetchJobDetails],
	);

	/** Accept cost_plus or schedule_of_rates bid and create one job_milestone for full amount. */
	const acceptBidWithSingleMilestone = useCallback(
		async (bid: BidWithSubcontractor) => {
			if (!id) return;
			try {
				const { data, error } = await supabase.rpc("accept_bid", {
					_bid_id: bid.id,
					_job_id: id,
				});
				if (error) throw error;
				const result = data as { success: boolean; error?: string };
				if (!result.success) {
					throw new Error(result.error || "Failed to accept bid");
				}

				const { error: milestoneError } = await supabase
					.from("job_milestones")
					.insert({
						job_id: id,
						title: "Payment on completion",
						description: null,
						amount: getBidTotalAmount(bid),
						order_index: 0,
						status: "pending",
					});
				if (milestoneError) throw milestoneError;

				triggerContractGenerationAfterAccept(
					id,
					bid.id,
					async () =>
						(await supabase.auth.getSession()).data.session?.access_token ??
						null,
				).catch(() => {});

				const subUserId = await getUserIdFromProfileId(bid.subcontractor_id);
				if (subUserId && job) {
					await createNotification({
						userId: subUserId,
						type: "bid_accepted",
						title: "Bid Accepted! 🎉",
						message: `Your bid for "${job.title}" has been accepted. Check the payment milestones.`,
						link: `/subcontractor/projects/${id}`,
						jobId: id,
					});
				}

				toast({
					title: "Bid Accepted",
					description: "Payment milestone created. One milestone set up.",
				});
				fetchJobDetails();
			} catch (error: any) {
				logger.error("Error accepting bid:", error);
				const msg = error?.message ?? "";
				if (
					msg.includes("awaiting review") || msg.includes("leave a review")
				) {
					setPendingReviewsRequiredOpen(true);
				} else {
					toast({
						title: "Error",
						description: msg || "Something went wrong",
						variant: "destructive",
					});
				}
			}
		},
		[id, job, profile?.id, fetchJobDetails],
	);

	/** Performs the actual accept (no payment-method gate). Used by handleAcceptBid and after payment method added. */
	const doAcceptBid = useCallback(
		(bid: BidWithSubcontractor) => {
			if (bid.pricing_type === "hourly") {
				if (!id) return;
				(async () => {
					try {
						const { data, error } = await supabase.rpc("accept_bid", {
							_bid_id: bid.id,
							_job_id: id,
						});

						if (error) throw error;

						const result = data as { success: boolean; error?: string };
						if (!result.success) {
							throw new Error(result.error || "Failed to accept bid");
						}

						triggerContractGenerationAfterAccept(
							id,
							bid.id,
							async () =>
								(await supabase.auth.getSession()).data.session?.access_token ??
								null,
						).catch(() => {});

						const subUserId = await getUserIdFromProfileId(bid.subcontractor_id);
						if (subUserId && job) {
							await createNotification({
								userId: subUserId,
								type: "bid_accepted",
								title: "Bid Accepted! 🎉",
								message: `Your hourly bid for "${job.title}" has been accepted. You can now log your timesheets.`,
								link: `/subcontractor/projects/${id}`,
								jobId: id,
							});
						}

						toast({
							title: "Bid Accepted",
							description: `Hourly contract started at $${bid.hourly_rate}/hr. The subcontractor can now log timesheets.`,
						});

						fetchJobDetails();
					} catch (error: any) {
						logger.error("Error accepting hourly bid:", error);
						const msg = error?.message ?? "";
						if (
							msg.includes("awaiting review") ||
							msg.includes("leave a review")
						) {
							setPendingReviewsRequiredOpen(true);
						} else {
							toast({
								title: "Error",
								description: msg || "Something went wrong",
								variant: "destructive",
							});
						}
					}
				})();
			} else {
				// Non-hourly: fixed (use sub's milestones) or cost_plus/schedule_of_rates (one auto milestone)
				const pricingType = bid.pricing_type ?? "fixed";
				const proposedMilestones = bid.bid_milestones ?? [];

				if (pricingType === "fixed" && proposedMilestones.length === 0) {
					toast({
						title: "Milestones required",
						description:
							"The subcontractor must propose payment milestones before you can accept this bid.",
						variant: "destructive",
					});
					return;
				}

				if (pricingType === "fixed" && proposedMilestones.length > 0) {
					acceptBidWithProposedMilestones(bid);
					return;
				}

				if (
					pricingType === "cost_plus" ||
					pricingType === "schedule_of_rates"
				) {
					acceptBidWithSingleMilestone(bid);
				}
			}
		},
		[
			id,
			job,
			profile?.id,
			fetchJobDetails,
			acceptBidWithProposedMilestones,
			acceptBidWithSingleMilestone,
		],
	);

	const handleAcceptBid = useCallback(
		(bid: BidWithSubcontractor) => {
			if (
				profile?.role === "builder" &&
				!profile?.default_payment_method_id
			) {
				setPendingAcceptBid(bid);
				setPaymentMethodRequiredOpen(true);
				return;
			}
			doAcceptBid(bid);
		},
		[profile?.role, profile?.default_payment_method_id, doAcceptBid],
	);

	const completePendingAcceptAfterPaymentMethodAdded = useCallback(() => {
		const bid = pendingAcceptBid;
		setPendingAcceptBid(null);
		setPaymentMethodRequiredOpen(false);
		if (bid) doAcceptBid(bid);
	}, [pendingAcceptBid, doAcceptBid]);

	const cancelPaymentMethodRequired = useCallback(() => {
		setPendingAcceptBid(null);
		setPaymentMethodRequiredOpen(false);
	}, []);

	const handleRejectBid = useCallback(
		async (bidId: string) => {
			try {
				// Get bid info for notification
				const bidToReject = bids.find((b) => b.id === bidId);

				const { error: bidError } = await supabase
					.from("bids")
					.update({ status: "rejected" })
					.eq("id", bidId);

				if (bidError) throw bidError;

				// Notify subcontractor their bid was rejected
				if (bidToReject && job) {
					const subUserId = await getUserIdFromProfileId(
						bidToReject.subcontractor_id,
					);
					if (subUserId) {
						await createNotification({
							userId: subUserId,
							type: "bid_rejected",
							title: "Bid Not Selected",
							message: `Your bid for "${job.title}" was not selected. Keep bidding on other jobs!`,
							link: `/subcontractor/projects/${id}`,
							jobId: id,
						});
					}
				}

				toast({
					title: "Bid Rejected",
					description: "The bid has been rejected",
				});

				fetchJobDetails();
			} catch (error: any) {
				logger.error("Error rejecting bid:", error);
				toast({
					title: "Error",
					description: error.message || "Something went wrong",
					variant: "destructive",
				});
			}
		},
		[bids, job, id, profile?.id, fetchJobDetails],
	);

	const handleApproveMilestone = useCallback(
		async (milestone: JobMilestone) => {
			setProcessingMilestone(true);
			try {
				const { error } = await supabase
					.from("job_milestones")
					.update({
						status: "approved",
						approved_at: new Date().toISOString(),
					})
					.eq("id", milestone.id);

				if (error) throw error;

				// Notify subcontractor that milestone was approved
				const acceptedBid = bids.find((b) => b.status === "accepted");
				if (acceptedBid && job) {
					const subUserId = await getUserIdFromProfileId(
						acceptedBid.subcontractor_id,
					);
					if (subUserId) {
						await createNotification({
							userId: subUserId,
							type: "milestone_approved",
							title: "Milestone Approved! ✅",
							message: `"${milestone.title}" for "${job.title}" has been approved. Payment will be released soon.`,
							link: `/subcontractor/projects/${id}`,
							jobId: id,
						});
					}
				}

				toast({
					title: "Work Approved",
					description: `"${milestone.title}" approved. Click "Pay Now" to release payment.`,
				});

				fetchJobDetails();
			} catch (error: any) {
				logger.error("Error approving milestone:", error);
				toast({
					title: "Error",
					description: error.message,
					variant: "destructive",
				});
			} finally {
				setProcessingMilestone(false);
			}
		},
		[bids, job, id, profile?.id, fetchJobDetails],
	);

	const handleApproveAndPayMilestone = useCallback(
		async (milestone: JobMilestone) => {
			setProcessingMilestone(true);
			setProcessingMilestoneId(milestone.id);
			try {
				// 1. Approve the milestone (required before create payment intent)
				const { error: updateError } = await supabase
					.from("job_milestones")
					.update({
						status: "approved",
						approved_at: new Date().toISOString(),
					})
					.eq("id", milestone.id);

				if (updateError) throw updateError;

				// 2. Get or create payment intent and capture
				let { data: paymentIntent } = await (supabase as any)
					.from("payment_intents")
					.select("stripe_payment_intent_id, status")
					.eq("milestone_id", milestone.id)
					.maybeSingle();

				if (!paymentIntent) {
					const {
						data: { session },
					} = await supabase.auth.getSession();
					if (!session?.access_token) {
						throw new Error("Not authenticated");
					}
					const createResponse = await fetch(
						"/api/stripe/payment-intents/create",
						{
							method: "POST",
							headers: {
								"Content-Type": "application/json",
								Authorization: `Bearer ${session.access_token}`,
							},
							body: JSON.stringify({ milestone_id: milestone.id }),
						},
					);
					if (!createResponse.ok) {
						const errorData = await createResponse.json();
						throw new Error(
							errorData.error ||
								"Failed to create payment intent. Please ensure you have a payment method set up.",
						);
					}
					const createData = await createResponse.json();
					paymentIntent = {
						stripe_payment_intent_id: createData.payment_intent_id,
						status: createData.status,
					};
				}

				if (paymentIntent.status === "requires_capture") {
					const {
						data: { session },
					} = await supabase.auth.getSession();
					if (!session?.access_token) {
						throw new Error("Not authenticated");
					}
					const captureResponse = await fetch(
						"/api/stripe/payment-intents/capture",
						{
							method: "POST",
							headers: {
								"Content-Type": "application/json",
								Authorization: `Bearer ${session.access_token}`,
							},
							body: JSON.stringify({
								payment_intent_id: paymentIntent.stripe_payment_intent_id,
							}),
						},
					);
					if (!captureResponse.ok) {
						const errorData = await captureResponse.json();
						throw new Error(errorData.error || "Failed to capture payment");
					}
				}

				await fetchJobDetails();

				const allPaid = milestones.every((m) =>
					m.id === milestone.id ? true : m.status === "paid",
				);
				if (allPaid && id) {
					await supabase
						.from("jobs")
						.update({ status: "completed" })
						.eq("id", id);
				}

				const acceptedBid = bids.find((b) => b.status === "accepted");
				if (acceptedBid && job) {
					const subUserId = await getUserIdFromProfileId(
						acceptedBid.subcontractor_id,
					);
					if (subUserId) {
						await createNotification({
							userId: subUserId,
							type: "milestone_paid",
							title: "Payment Received! 💰",
							message: `$${milestone.amount.toLocaleString()} has been released for "${milestone.title}" on "${job.title}".${allPaid ? " Job completed!" : ""}`,
							link: `/subcontractor/projects/${id}`,
							jobId: id,
						});
					}
				}

			toast({
				title: "Work approved and payment released",
				description: `$${milestone.amount.toLocaleString()} for "${milestone.title}"`,
			});
			fetchJobDetails();
		} catch (error: any) {
			logger.error("Error approving and paying milestone:", error);
			setProcessingMilestoneId(null);
			setMilestonePaymentError({ id: milestone.id, message: error.message });
			toast({
				title: "Payment Failed",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setProcessingMilestone(false);
		}
	},
	[milestones, bids, job, id, fetchJobDetails],
);

const handleDisputeMilestone = useCallback(
		async (milestone: JobMilestone) => {
			setProcessingMilestone(true);
			try {
				// Cancel payment intent if it exists
				try {
					const { data: paymentIntent } = await (supabase as any)
						.from("payment_intents")
						.select("stripe_payment_intent_id, status")
						.eq("milestone_id", milestone.id)
						.maybeSingle();

					if (paymentIntent && paymentIntent.status === "requires_capture") {
						const {
							data: { session },
						} = await supabase.auth.getSession();

						if (session?.access_token) {
							const cancelResponse = await fetch(
								"/api/stripe/payment-intents/cancel",
								{
									method: "POST",
									headers: {
										"Content-Type": "application/json",
										Authorization: `Bearer ${session.access_token}`,
									},
									body: JSON.stringify({
										payment_intent_id: paymentIntent.stripe_payment_intent_id,
									}),
								},
							);

							if (!cancelResponse.ok) {
								logger.error("Failed to cancel payment intent on dispute");
							}
						}
					}
				} catch (cancelError: any) {
					logger.error("Error canceling payment intent:", cancelError);
				}

				const { error } = await supabase
					.from("job_milestones")
					.update({
						status: "disputed",
					})
					.eq("id", milestone.id);

				if (error) throw error;

				// Notify subcontractor about the dispute
				const acceptedBid = bids.find((b) => b.status === "accepted");
				if (acceptedBid && job) {
					const subUserId = await getUserIdFromProfileId(
						acceptedBid.subcontractor_id,
					);
					if (subUserId) {
						await createNotification({
							userId: subUserId,
							type: "milestone_disputed",
							title: "Milestone Disputed ⚠️",
							message: `The builder has raised a dispute for "${milestone.title}" on "${job.title}". Please contact them to resolve.`,
							link: `/subcontractor/projects/${id}`,
							jobId: id,
						});
					}
				}

				toast({
					title: "Dispute Raised",
					description: `Please contact the subcontractor to resolve the issue with "${milestone.title}"`,
				});

				fetchJobDetails();
			} catch (error: any) {
				logger.error("Error disputing milestone:", error);
				toast({
					title: "Error",
					description: error.message,
					variant: "destructive",
				});
			} finally {
				setProcessingMilestone(false);
			}
		},
		[bids, job, id, profile?.id, fetchJobDetails],
	);

	const handleRefundMilestone = useCallback(
		(milestone: JobMilestone, stripePaymentIntentId: string) => {
			const remaining =
				refundableRemainingByStripePiId[stripePaymentIntentId] ?? milestone.amount;
			setRefundConfirm({
				stripePaymentIntentId,
				amount: remaining,
				label: milestone.title,
				refundAmount: remaining,
			});
		},
		[refundableRemainingByStripePiId],
	);

	const handleRefundHourly = useCallback(() => {
		if (!hourlyPaymentIntent?.stripe_payment_intent_id) return;
		const amountCents =
			typeof hourlyPaymentIntent.amount === "number"
				? hourlyPaymentIntent.amount
				: Number(hourlyPaymentIntent.amount);
		const amountDollars = amountCents / 100;
		const remaining =
			refundableRemainingByStripePiId[hourlyPaymentIntent.stripe_payment_intent_id] ??
			amountDollars;
		setRefundConfirm({
			stripePaymentIntentId: hourlyPaymentIntent.stripe_payment_intent_id,
			amount: remaining,
			label: "Timesheet payment",
			refundAmount: remaining,
		});
	}, [hourlyPaymentIntent, refundableRemainingByStripePiId]);

	const confirmRefund = useCallback(async () => {
		if (!refundConfirm) return;
		const { refundAmount } = refundConfirm;
		if (refundAmount <= 0 || refundAmount > refundConfirm.amount) {
			toast({
				title: "Invalid amount",
				description:
					"Refund amount must be greater than 0 and not more than the amount paid.",
				variant: "destructive",
			});
			return;
		}
		setRefunding(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}
			const res = await fetch("/api/stripe/refunds/create", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify({
					payment_intent_id: refundConfirm.stripePaymentIntentId,
					amount: refundAmount,
				}),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.error || "Refund failed");
			toast({
				title: "Refund initiated",
				description: `$${data.amount?.toFixed(2) ?? "—"} will be refunded.`,
			});
			setRefundConfirm(null);
			fetchJobDetails();
		} catch (error: unknown) {
			const message = error instanceof Error ? error.message : "Refund failed";
			toast({
				title: "Refund failed",
				description: message,
				variant: "destructive",
			});
		} finally {
			setRefunding(false);
		}
	}, [refundConfirm, fetchJobDetails]);

	const handlePayMilestone = useCallback(
		async (milestone: JobMilestone) => {
			setProcessingMilestone(true);
			setProcessingMilestoneId(milestone.id);
			try {
				// Get payment intent for this milestone
				let { data: paymentIntent } = await (supabase as any)
					.from("payment_intents")
					.select("stripe_payment_intent_id, status")
					.eq("milestone_id", milestone.id)
					.maybeSingle();

				if (!paymentIntent) {
					// Try to create payment intent if it doesn't exist
					const {
						data: { session },
					} = await supabase.auth.getSession();

					if (!session?.access_token) {
						throw new Error("Not authenticated");
					}

					const createResponse = await fetch(
						"/api/stripe/payment-intents/create",
						{
							method: "POST",
							headers: {
								"Content-Type": "application/json",
								Authorization: `Bearer ${session.access_token}`,
							},
							body: JSON.stringify({ milestone_id: milestone.id }),
						},
					);

					if (!createResponse.ok) {
						const errorData = await createResponse.json();
						throw new Error(
							errorData.error ||
								"Failed to create payment intent. Please ensure you have a payment method set up.",
						);
					}

					const createData = await createResponse.json();
					paymentIntent = {
						stripe_payment_intent_id: createData.payment_intent_id,
						status: createData.status,
					};
				}

				// Capture payment intent only when it requires capture (e.g. card); au_becs_debit is already captured
				if (paymentIntent.status === "requires_capture") {
					const {
						data: { session },
					} = await supabase.auth.getSession();

					if (!session?.access_token) {
						throw new Error("Not authenticated");
					}

					const captureResponse = await fetch(
						"/api/stripe/payment-intents/capture",
						{
							method: "POST",
							headers: {
								"Content-Type": "application/json",
								Authorization: `Bearer ${session.access_token}`,
							},
							body: JSON.stringify({
								payment_intent_id: paymentIntent.stripe_payment_intent_id,
							}),
						},
					);

					if (!captureResponse.ok) {
						const errorData = await captureResponse.json();
						throw new Error(errorData.error || "Failed to capture payment");
					}
				}

				// Refresh job details to get updated milestone status
				await fetchJobDetails();

				// Check if all milestones are paid
				const allPaid = milestones.every((m) =>
					m.id === milestone.id ? true : m.status === "paid",
				);

				// If all paid, mark job as completed
				if (allPaid && id) {
					await supabase
						.from("jobs")
						.update({ status: "completed" })
						.eq("id", id);
				}

				// Notify subcontractor about payment
				const acceptedBid = bids.find((b) => b.status === "accepted");
				if (acceptedBid && job) {
					const subUserId = await getUserIdFromProfileId(
						acceptedBid.subcontractor_id,
					);
					if (subUserId) {
						await createNotification({
							userId: subUserId,
							type: "milestone_paid",
							title: "Payment Received! 💰",
							message: `$${milestone.amount.toLocaleString()} has been released for "${milestone.title}" on "${job.title}".${allPaid ? " Job completed!" : ""}`,
							link: `/subcontractor/projects/${id}`,
							jobId: id,
						});
					}
				}

			toast({
				title: "Payment Released",
				description: `$${milestone.amount.toLocaleString()} paid for "${milestone.title}"`,
			});

			fetchJobDetails();
		} catch (error: any) {
			logger.error("Error paying milestone:", error);
			setProcessingMilestoneId(null);
			setMilestonePaymentError({ id: milestone.id, message: error.message });
			toast({
				title: "Payment Failed",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setProcessingMilestone(false);
		}
	},
	[milestones, bids, job, id, profile?.id, fetchJobDetails],
);

	/** Sum of approved time log amounts for display and eligibility */
	const getApprovedTimeLogsTotal = useCallback(
		(logs: TimeLog[], hourlyRate: number): number => {
			return logs
				.filter((l) => l.status === "approved")
				.reduce((sum, l) => {
					if (l.total_amount != null) return sum + l.total_amount;
					if (Array.isArray(l.worker_details)) {
						return (
							sum +
							(l.worker_details as { rate?: number; hours?: number }[]).reduce(
								(s, w) => s + (w.rate ?? 0) * (w.hours ?? 0),
								0,
							)
						);
					}
					return sum + (l.hours_worked ?? 0) * hourlyRate;
				}, 0);
		},
		[],
	);

	const handlePayHourly = useCallback(async () => {
		if (!id || !profile || !job) return;
		const acceptedBid = bids.find((b) => b.status === "accepted") as
			| BidWithSubcontractor
			| undefined;
		if (!acceptedBid?.hourly_rate) return;

		setPayingHourly(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			let pi = hourlyPaymentIntent;
			const canUseExisting =
				pi && canCapturePaymentIntent(pi.status);

			if (!canUseExisting) {
				const createRes = await fetch(
					"/api/stripe/payment-intents/create",
					{
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							Authorization: `Bearer ${session.access_token}`,
						},
						body: JSON.stringify({ job_id: id }),
					},
				);
				if (!createRes.ok) {
					const err = await createRes.json();
					throw new Error(
						err.error ||
							"Failed to create payment. Ensure you have a payment method set up.",
					);
				}
				const data = await createRes.json();
			pi = {
				id: "",
				stripe_payment_intent_id: data.payment_intent_id,
				status: data.status,
				amount: data.amount,
				updated_at: new Date().toISOString(),
			};
			}

			// Capture only when payment requires capture (e.g. card); au_becs_debit is already captured
			if (pi!.status === "requires_capture") {
				const captureRes = await fetch(
					"/api/stripe/payment-intents/capture",
					{
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							Authorization: `Bearer ${session.access_token}`,
						},
						body: JSON.stringify({
							payment_intent_id: pi!.stripe_payment_intent_id,
						}),
					},
				);
				if (!captureRes.ok) {
					const err = await captureRes.json();
					throw new Error(err.error || "Failed to capture payment");
				}
			}

		const amount = (pi!.amount ?? 0) / 100;
		toast({
			title: "Payment initiated",
			description: `$${amount.toLocaleString()} payment for timesheets is being processed.`,
		});
		await fetchJobDetails();
	} catch (e: unknown) {
		logger.error("Error paying for timesheets:", e);
		const message = e instanceof Error ? e.message : "Failed to pay";
		setPayingHourly(false);
		setHourlyPaymentError(message);
		toast({
			title: "Payment Failed",
			description: message,
			variant: "destructive",
		});
	}
	}, [id, profile, job, bids, hourlyPaymentIntent, fetchJobDetails]);

	const handleAcceptSiteVisit = useCallback(
		async (requestId: string, acceptedDate: string, notes: string) => {
			setProcessingSiteVisit(true);
			try {
				// Get the site visit request to find subcontractor and existing time_slots
				const visitRequest = siteVisits.find((sv) => sv.id === requestId);

				const acceptedDateKey = toDateKey(acceptedDate);
				const time_slots =
					visitRequest != null
						? {
								...(visitRequest.time_slots ?? {}),
								[acceptedDateKey]:
									visitRequest.time_slots?.[acceptedDateKey] ?? "09:00-17:00",
							}
						: { [acceptedDateKey]: "09:00-17:00" };

				const { error } = await supabase
					.from("site_visit_requests")
					.update({
						status: "accepted",
						accepted_date: acceptedDate,
						builder_notes: notes || null,
						time_slots,
					})
					.eq("id", requestId);

				if (error) throw error;

				// Notify subcontractor
				if (visitRequest && job) {
					const subUserId = await getUserIdFromProfileId(
						visitRequest.subcontractor_id,
					);
					if (subUserId) {
						await createNotification({
							userId: subUserId,
							type: "site_visit_accepted",
							title: "Site Visit Confirmed! 📅",
							message: `Your site visit for "${job.title}" is confirmed for ${format(new Date(acceptedDate), "MMMM d, yyyy")}.`,
							link: `/subcontractor/projects/${id}`,
							jobId: id,
							callerProfileId: profile?.id,
						});
					}
				}

				toast({
					title: "Site Visit Confirmed",
					description: `Visit scheduled for ${format(new Date(acceptedDate), "MMMM d, yyyy")}`,
				});

				fetchJobDetails();
			} catch (error: any) {
				logger.error("Error accepting site visit:", error);
				toast({
					title: "Error",
					description: error.message,
					variant: "destructive",
				});
			} finally {
				setProcessingSiteVisit(false);
			}
		},
		[siteVisits, job, id, profile?.id, fetchJobDetails],
	);

	const handleRejectSiteVisit = useCallback(
		async (requestId: string, notes: string) => {
			setProcessingSiteVisit(true);
			try {
				// Get the site visit request to find subcontractor
				const visitRequest = siteVisits.find((sv) => sv.id === requestId);

				const { error } = await supabase
					.from("site_visit_requests")
					.update({
						status: "rejected",
						builder_notes: notes || null,
					})
					.eq("id", requestId);

				if (error) throw error;

				// Notify subcontractor
				if (visitRequest && job) {
					const subUserId = await getUserIdFromProfileId(
						visitRequest.subcontractor_id,
					);
					if (subUserId) {
						await createNotification({
							userId: subUserId,
							type: "site_visit_rejected",
							title: "Site Visit Update",
							message: `Your site visit request for "${job.title}" was declined.${notes ? ` Reason: ${notes}` : ""}`,
							link: `/subcontractor/projects/${id}`,
							jobId: id,
							callerProfileId: profile?.id,
						});
					}
				}

				toast({ title: "Site Visit Declined" });
				fetchJobDetails();
			} catch (error: any) {
				logger.error("Error rejecting site visit:", error);
				toast({
					title: "Error",
					description: error.message,
					variant: "destructive",
				});
			} finally {
				setProcessingSiteVisit(false);
			}
		},
		[siteVisits, job, id, profile?.id, fetchJobDetails],
	);

	const handleApproveTimeLog = useCallback(
		async (log: TimeLog) => {
			setProcessingTimeLog(true);
			try {
				const { error } = await supabase
					.from("time_logs")
					.update({ status: "approved" })
					.eq("id", log.id);

				if (error) throw error;

				// Notify subcontractor about approval
				const subUserId = await getUserIdFromProfileId(log.subcontractor_id);
				if (subUserId && job) {
					// hours_worked is stored as the TOTAL hours across all workers
					const totalHours = log.hours_worked;
					await createNotification({
						userId: subUserId,
						type: "time_log_approved",
						title: "Timesheet Approved ✅",
						message: `Your timesheet for ${totalHours} worker-hours on "${job.title}" has been approved`,
						link: `/subcontractor/projects/${id}`,
						jobId: id,
					});
				}

				toast({
					title: "Time Approved",
					description: `${log.hours_worked} hours approved`,
				});
				fetchJobDetails();
			} catch (error: any) {
				toast({
					title: "Error",
					description: error.message,
					variant: "destructive",
				});
			} finally {
				setProcessingTimeLog(false);
			}
		},
		[job, id, profile?.id, fetchJobDetails],
	);

	const handleRejectTimeLog = useCallback((log: TimeLog) => {
		setRejectingLog(log);
		setRejectDialogOpen(true);
	}, []);

	const handleRejectTimeLogConfirm = useCallback(
		async (rejection_reason: string, rejection_notes: string) => {
			if (!rejectingLog || !id || !job) return;
			setProcessingTimeLog(true);
			try {
				const token = (
					await supabase.auth.getSession()
				).data.session?.access_token;
				if (!token) {
					toast({ title: "Session expired", variant: "destructive" });
					return;
				}
				const res = await fetch(
					`/api/time-logs/${rejectingLog.id}/reject`,
					{
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							Authorization: `Bearer ${token}`,
						},
						body: JSON.stringify({
							rejection_reason: rejection_reason || null,
							rejection_notes: rejection_notes || null,
						}),
					},
				);
				const data = await res.json().catch(() => ({}));
				if (!res.ok) {
					throw new Error(data.error ?? "Failed to reject");
				}

				const subUserId = await getUserIdFromProfileId(
					rejectingLog.subcontractor_id,
				);
				if (subUserId) {
					await createNotification({
						userId: subUserId,
						type: "time_log_rejected",
						title: "Timesheet Needs Attention",
						message: `Your timesheet for "${job.title}" was not approved. Please contact the builder for details.`,
						link: `/subcontractor/projects/${id}`,
						jobId: id,
					});
				}

				toast({ title: "Time Rejected" });
				setRejectDialogOpen(false);
				setRejectingLog(null);
				fetchJobDetails();
			} catch (error: any) {
				toast({
					title: "Error",
					description: error.message,
					variant: "destructive",
				});
			} finally {
				setProcessingTimeLog(false);
			}
		},
		[rejectingLog, job, id, fetchJobDetails],
	);

	const handleApproveHourlyJobCompletion = useCallback(async () => {
		if (!id || !profile || !job) return;
		if (!completionRequest || completionRequest.status !== "requested") return;

		const hasPending = timeLogs.some((l) => l.status === "pending");
		if (hasPending) {
			toast({
				title: "Approve pending timesheets first",
				description:
					"There are still timesheets awaiting approval for this job.",
				variant: "destructive",
			});
			return;
		}

		setApprovingCompletion(true);
		try {
			const now = new Date().toISOString();
			const todayDateOnly = now.slice(0, 10); // YYYY-MM-DD for jobs.end_date (DATE column)

			const { error: reqError } = await supabase
				.from("job_completion_requests")
				.update({
					status: "approved",
					approved_at: now,
					approved_by: profile.id,
				})
				.eq("job_id", id);
			if (reqError) throw reqError;

			const { error: jobError } = await supabase
				.from("jobs")
				.update({ status: "completed", end_date: todayDateOnly })
				.eq("id", id);
			if (jobError) throw jobError;

			const acceptedBid = bids.find((b) => b.status === "accepted");
			if (acceptedBid) {
				const subUserId = await getUserIdFromProfileId(
					acceptedBid.subcontractor_id,
				);
				if (subUserId) {
					await createNotification({
						userId: subUserId,
						type: "job_completion_approved",
						title: "Job completed ✅",
						message: `The builder has completed "${job.title}". Thanks for your work.`,
						link: `/subcontractor/projects/${id}`,
						jobId: id,
					});
				}
			}

			toast({
				title: "Job completed",
				description: "The job has been closed out.",
			});
			fetchJobDetails();
		} catch (e: any) {
			logger.error("Failed to approve hourly job completion", e);
			toast({
				title: "Error",
				description: e.message || "Could not complete job",
				variant: "destructive",
			});
		} finally {
			setApprovingCompletion(false);
		}
	}, [id, profile, job, completionRequest, timeLogs, bids, fetchJobDetails]);

	// Derived values
	const pendingBids = useMemo(
		() => bids.filter((b) => b.status === "pending"),
		[bids],
	);
	const acceptedBid = useMemo(
		() => bids.find((b) => b.status === "accepted"),
		[bids],
	);

	return {
		// State
		job,
		bids,
		milestones,
		siteVisits,
		timeLogs,
		completionRequest,
		approvingCompletion,
		subcontractorRatings,
		loading,
		processingMilestone,
		processingMilestoneId,
		milestonePaymentError,
		processingSiteVisit,
		processingTimeLog,
		myReview,
		otherReview,
		variations,
		variationDialogOpen,
		compareDialogOpen,
		hourlyPaymentIntent,
		payingHourly,
		hourlyPaymentError,
		refundConfirm,
		refunding,
		refundableRemainingByStripePiId,
		pendingRefundRequestsCount,
		refundRequestsDialogOpen,
		inviteDialogOpen,
		// Derived
		pendingBids,
		acceptedBid,
		// Data fetching
		fetchJobDetails,
		fetchPendingRefundRequests,
		// Handlers
		handleAcceptBid,
		handleRejectBid,
		handleApproveMilestone,
		handleApproveAndPayMilestone,
		handleDisputeMilestone,
		handleRefundMilestone,
		handleRefundHourly,
		confirmRefund,
		handlePayMilestone,
		handleDismissMilestonePaymentError: () => setMilestonePaymentError(null),
		handleDismissHourlyPaymentError: () => {
			setHourlyPaymentError(null);
		},
		getApprovedTimeLogsTotal,
		handlePayHourly,
		handleAcceptSiteVisit,
		handleRejectSiteVisit,
		handleApproveTimeLog,
		handleRejectTimeLog,
		handleRejectTimeLogConfirm,
		rejectDialogOpen,
		setRejectDialogOpen,
		rejectingLog,
		handleApproveHourlyJobCompletion,
		// Dialog setters
		setInviteDialogOpen,
		setVariationDialogOpen,
		setCompareDialogOpen,
		setRefundConfirm,
		setRefundRequestsDialogOpen,
		// Payment method required (gate for quote acceptance)
		paymentMethodRequiredOpen,
		setPaymentMethodRequiredOpen,
		pendingAcceptBid,
		completePendingAcceptAfterPaymentMethodAdded,
		cancelPaymentMethodRequired,
		// Pending reviews required (block accept until reviews left)
		pendingReviewsRequiredOpen,
		setPendingReviewsRequiredOpen,
		// Refund amount setter
		setRefundAmount: useCallback((amount: number) => {
			setRefundConfirm((prev) =>
				prev
					? {
							...prev,
							refundAmount: amount,
						}
					: null,
			);
		}, []),
	};
}

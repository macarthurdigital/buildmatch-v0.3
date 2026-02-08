"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
	ArrowLeft,
	Calendar,
	Check,
	CheckCircle,
	Clock,
	CreditCard,
	FileEdit,
	MapPin,
	MessageSquare,
	Shield,
	Star,
	User,
	X,
	XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
	GSTBreakdownDisplay,
	GSTRegistrationBadge,
} from "@/components/gst-breakdown";
import MilestoneList, {
	type JobMilestone,
} from "@/components/milestones/MilestoneList";
import MilestoneSetupDialog, {
	type Milestone,
} from "@/components/milestones/MilestoneSetupDialog";
import ProposedMilestonesList, {
	type BidMilestone,
} from "@/components/milestones/ProposedMilestonesList";
import TenderComparisonDialog from "@/components/bids/TenderComparisonDialog";
import { RefundRequestsDialog } from "@/components/refunds/RefundRequestsDialog";
import JobHistoryTable from "@/components/job-history/JobHistoryTable";
import SubcontractorProfileDialog from "@/components/profile/SubcontractorProfileDialog";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import ReviewPromptCard from "@/components/reviews/ReviewPromptCard";
import BuilderSiteVisitCard from "@/components/site-visits/BuilderSiteVisitCard";
import type { SiteVisitRequest } from "@/components/site-visits/SiteVisitStatus";
import TimeLogList, {
	type TimeLog,
} from "@/components/time-tracking/TimeLogList";
import { EscalationBanner } from "@/components/trust-safety/EscalationBanner";
import { StripeDisputesCard } from "@/components/trust-safety/StripeDisputesCard";
import { TrustSafetyActions } from "@/components/trust-safety/TrustSafetyActions";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	RadioGroup,
	RadioGroupItem,
} from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import VariationList, {
	type JobVariation,
} from "@/components/variations/VariationList";
import VariationRequestDialog from "@/components/variations/VariationRequestDialog";
import VariationSummary from "@/components/variations/VariationSummary";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useJobHistory } from "@/hooks/useJobHistory";
import { useStartConversation } from "@/hooks/useChat";
import { fetchProfileRatings } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import { calculateGST, formatCurrency } from "@/lib/gst";
import { logger } from "@/lib/logger";
import {
	canCapturePaymentIntent,
	canRefundPaymentIntent,
	canShowPayForPayment,
	getHourlyPaymentDisplayState,
} from "@/lib/stripe/payment-intents";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import {
	type Bid,
	type Job,
	type Profile,
	type Review,
	type SubcontractorProfile,
	TRADE_TYPE_LABELS,
} from "@/lib/types";

type BidWithSubcontractor = Bid & {
	subcontractor: Profile & {
		subcontractor_profile?: (SubcontractorProfile & {
			is_gst_registered?: boolean;
		})[];
	};
	pricing_type?: string;
	hourly_rate?: number;
	estimated_hours?: number;
	is_gst_inclusive?: boolean;
	bid_milestones?: BidMilestone[];
};

type SiteVisitWithSubcontractor = SiteVisitRequest & {
	subcontractor?: {
		id: string;
		full_name: string;
		company_name: string | null;
	};
};

export default function BuilderJobDetail() {
	const { id } = useParams<{ id: string }>();
	const router = useRouter();
	const { profile } = useAuth();
	const [job, setJob] = useState<Job | null>(null);
	const [bids, setBids] = useState<BidWithSubcontractor[]>([]);
	const [milestones, setMilestones] = useState<JobMilestone[]>([]);
	const [siteVisits, setSiteVisits] = useState<SiteVisitWithSubcontractor[]>(
		[],
	);
	const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
	const [completionRequest, setCompletionRequest] = useState<any | null>(null);
	const [approvingCompletion, setApprovingCompletion] = useState(false);
	const [subcontractorRatings, setSubcontractorRatings] = useState<
		Map<string, { avgRating: number; totalReviews: number }>
	>(new Map());
	const [loading, setLoading] = useState(true);
	const [milestoneDialogOpen, setMilestoneDialogOpen] = useState(false);
	const [selectedBid, setSelectedBid] = useState<BidWithSubcontractor | null>(
		null,
	);
	const [processingMilestone, setProcessingMilestone] = useState(false);
	const [processingSiteVisit, setProcessingSiteVisit] = useState(false);
	const [processingTimeLog, setProcessingTimeLog] = useState(false);
	const [myReview, setMyReview] = useState<Review | null>(null);
	const [otherReview, setOtherReview] = useState<Review | null>(null);
	const [variations, setVariations] = useState<JobVariation[]>([]);
	const [variationDialogOpen, setVariationDialogOpen] = useState(false);
	const [compareDialogOpen, setCompareDialogOpen] = useState(false);
	const [hourlyPaymentIntent, setHourlyPaymentIntent] = useState<{
		id: string;
		stripe_payment_intent_id: string;
		status: string;
		amount: number;
	} | null>(null);
	const [payingHourly, setPayingHourly] = useState(false);
	const [refundConfirm, setRefundConfirm] = useState<{
		stripePaymentIntentId: string;
		amount: number;
		label: string;
		refundAmount: number;
	} | null>(null);
	const [refunding, setRefunding] = useState(false);
	const [refundableRemainingByStripePiId, setRefundableRemainingByStripePiId] =
		useState<Record<string, number>>({});
	const [pendingRefundRequestsCount, setPendingRefundRequestsCount] =
		useState(0);
	const [refundRequestsDialogOpen, setRefundRequestsDialogOpen] =
		useState(false);
	const { entries: jobHistoryEntries, loading: jobHistoryLoading } =
		useJobHistory(id);

	useEffect(() => {
		if (id && profile) fetchJobDetails();
	}, [id, profile]);

	const fetchPendingRefundRequests = async () => {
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
	};

	useEffect(() => {
		if (id && profile) fetchPendingRefundRequests();
	}, [id, profile]);

	const fetchJobDetails = async () => {
		if (!id) return;
		try {
			const { data: jobData } = await supabase
				.from("jobs")
				.select("*")
				.eq("id", id)
				.maybeSingle();

			if (jobData) setJob(jobData as Job);

			// SECURITY: Only select public-safe fields from subcontractor profiles
			// Do NOT select: email, phone, abn, referred_by (sensitive fields)
			const { data: bidsData } = await supabase
				.from("bids")
				.select(
					"*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, role, subcontractor_profile:subcontractor_profiles(id, trades, years_experience, hourly_rate, bio, service_areas, is_gst_registered)), bid_milestones(*)",
				)
				.eq("job_id", id)
				.order("created_at", { ascending: false });

			if (bidsData) {
				setBids(bidsData as unknown as BidWithSubcontractor[]);

				// Fetch ratings for all subcontractors
				const subcontractorIds = bidsData.map((b: any) => b.subcontractor_id);
				const ratings = await fetchProfileRatings(subcontractorIds);
				setSubcontractorRatings(ratings);
			}

			// Fetch milestones
			const { data: milestonesData } = await supabase
				.from("job_milestones")
				.select("*")
				.eq("job_id", id)
				.order("order_index", { ascending: true });

			if (milestonesData) setMilestones(milestonesData as JobMilestone[]);

			// Fetch site visit requests
			const { data: visitsData } = await supabase
				.from("site_visit_requests")
				.select(
					"*, subcontractor:profiles!site_visit_requests_subcontractor_id_fkey(id, full_name, company_name)",
				)
				.eq("job_id", id)
				.order("created_at", { ascending: false });

			if (visitsData)
				setSiteVisits(visitsData as unknown as SiteVisitWithSubcontractor[]);

			// Fetch time logs for hourly jobs
			const { data: timeLogsData } = await supabase
				.from("time_logs")
				.select("*")
				.eq("job_id", id)
				.order("work_date", { ascending: false });

			if (timeLogsData) setTimeLogs(timeLogsData as TimeLog[]);

			// Fetch hourly job completion request (if any)
			const { data: completionData } = await supabase
				.from("job_completion_requests")
				.select("*")
				.eq("job_id", id)
				.maybeSingle();
			setCompletionRequest(completionData || null);

			// Fetch all payment intents for this job (hourly + milestones) for refund remaining
			const { data: allPis } = await (supabase as any)
				.from("payment_intents")
				.select("id, stripe_payment_intent_id, status, amount, milestone_id")
				.eq("job_id", id);
			const piList = (allPis ?? []) as {
				id: string;
				stripe_payment_intent_id: string;
				status: string;
				amount: number;
				milestone_id: string | null;
			}[];
			const hourlyRow = piList.find((p) => p.milestone_id == null) ?? null;
			setHourlyPaymentIntent(
				hourlyRow
					? {
							id: hourlyRow.id,
							stripe_payment_intent_id: hourlyRow.stripe_payment_intent_id,
							status: hourlyRow.status,
							amount: hourlyRow.amount,
						}
					: null,
			);
			// Refunds: payment_intents.amount in cents, refunds.amount in dollars
			const piIds = piList.map((p) => p.id);
			const remainingByStripeId: Record<string, number> = {};
			if (piIds.length > 0) {
				const { data: refundsData } = await (supabase as any)
					.from("refunds")
					.select("payment_intent_id, amount")
					.in("payment_intent_id", piIds);
				const refundsList = (refundsData ?? []) as {
					payment_intent_id: string;
					amount: number;
				}[];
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
			}
			setRefundableRemainingByStripePiId(remainingByStripeId);

			// Fetch reviews for this job
			if (profile) {
				const { data: reviewsData } = await supabase
					.from("reviews")
					.select("*")
					.eq("job_id", id);

				if (reviewsData) {
					const mine = reviewsData.find((r) => r.reviewer_id === profile.id);
					const other = reviewsData.find((r) => r.reviewee_id === profile.id);
					setMyReview((mine as Review) || null);
					setOtherReview((other as Review) || null);
				}
			}

			// Fetch variations for this job
			const { data: variationsData } = await supabase
				.from("job_variations")
				.select(
					"*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)",
				)
				.eq("job_id", id)
				.order("created_at", { ascending: false });

			if (variationsData) setVariations(variationsData as JobVariation[]);
		} catch (error) {
			logger.error("Error fetching job:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleAcceptBid = async (bid: BidWithSubcontractor) => {
		// Run accept path immediately (no prior awaits) so a full page reload cannot interrupt before RPC runs.
		// Payment method is validated when creating payment intents for milestones; we no longer gate here.

		if (bid.pricing_type === "hourly") {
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

				// Notify subcontractor their bid was accepted
				const subUserId = await getUserIdFromProfileId(bid.subcontractor_id);
				if (subUserId && job) {
					await createNotification({
						userId: subUserId,
						type: "bid_accepted",
						title: "Bid Accepted! 🎉",
						message: `Your hourly bid for "${job.title}" has been accepted. You can now log your timesheets.`,
						link: `/subcontractor/jobs/${id}`,
						jobId: id,
						callerProfileId: profile?.id,
					});
				}

				toast({
					title: "Bid Accepted",
					description: `Hourly contract started at $${bid.hourly_rate}/hr. The subcontractor can now log timesheets.`,
				});

				fetchJobDetails();
			} catch (error: any) {
				logger.error("Error accepting hourly bid:", error);
				toast({
					title: "Error",
					description: error.message || "Something went wrong",
					variant: "destructive",
				});
			}
		} else {
			// For fixed-price bids, open milestone setup dialog
			setSelectedBid(bid);
			setMilestoneDialogOpen(true);
		}
	};

	const handleCreateMilestones = async (milestonesToCreate: Milestone[]) => {
		if (!selectedBid || !id) return;

		try {
			// First accept the bid
			const { data, error } = await supabase.rpc("accept_bid", {
				_bid_id: selectedBid.id,
				_job_id: id,
			});

			if (error) throw error;

			const result = data as { success: boolean; error?: string };
			if (!result.success) {
				throw new Error(result.error || "Failed to accept bid");
			}

			// Use proposed milestones from bid if available, otherwise use dialog milestones
			const proposedMilestones = selectedBid.bid_milestones || [];
			const finalMilestones =
				proposedMilestones.length > 0
					? proposedMilestones.map((m, i) => ({
							job_id: id,
							title: m.title,
							description: m.description || null,
							amount: m.amount,
							order_index: m.order_index ?? i,
							status: "pending",
						}))
					: milestonesToCreate.map((m) => ({
							job_id: id,
							title: m.title,
							description: m.description || null,
							amount: m.amount,
							order_index: m.order_index,
							status: "pending",
						}));

			const { error: milestoneError } = await supabase
				.from("job_milestones")
				.insert(finalMilestones);

			if (milestoneError) throw milestoneError;

			// Notify subcontractor their bid was accepted
			const subUserId = await getUserIdFromProfileId(
				selectedBid.subcontractor_id,
			);
			if (subUserId && job) {
				await createNotification({
					userId: subUserId,
					type: "bid_accepted",
					title: "Bid Accepted! 🎉",
					message: `Your bid for "${job.title}" has been accepted. Check the payment milestones.`,
					link: `/subcontractor/jobs/${id}`,
					jobId: id,
					callerProfileId: profile?.id,
				});
			}

			toast({
				title: "Bid Accepted",
				description: `Payment milestones created. ${finalMilestones.length} milestones set up.`,
			});

			setMilestoneDialogOpen(false);
			setSelectedBid(null);
			fetchJobDetails();
		} catch (error: any) {
			logger.error("Error accepting bid:", error);
			toast({
				title: "Error",
				description: error.message || "Something went wrong",
				variant: "destructive",
			});
			throw error;
		}
	};

	const handleRejectBid = async (bidId: string) => {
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
						link: `/subcontractor/jobs/${id}`,
						jobId: id,
						callerProfileId: profile?.id,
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
	};

	const handleApproveMilestone = async (milestone: JobMilestone) => {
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

			// Payment intent is created only when builder clicks "Pay Now"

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
						link: `/subcontractor/jobs/${id}`,
						jobId: id,
						callerProfileId: profile?.id,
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
	};

	const handleDisputeMilestone = async (milestone: JobMilestone) => {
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
							});

						if (!cancelResponse.ok) {
							logger.error("Failed to cancel payment intent on dispute");
							// Don't fail the dispute if cancel fails
						}
					}
				}
			} catch (cancelError: any) {
				logger.error("Error canceling payment intent:", cancelError);
				// Don't fail the dispute if cancel fails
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
						link: `/subcontractor/jobs/${id}`,
						jobId: id,
						callerProfileId: profile?.id,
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
	};

	const handleRefundMilestone = (
		milestone: JobMilestone,
		stripePaymentIntentId: string,
	) => {
		const remaining =
			refundableRemainingByStripePiId[stripePaymentIntentId] ?? milestone.amount;
		setRefundConfirm({
			stripePaymentIntentId,
			amount: remaining,
			label: milestone.title,
			refundAmount: remaining,
		});
	};

	const handleRefundHourly = () => {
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
	};

	const confirmRefund = async () => {
		if (!refundConfirm) return;
		const { refundAmount } = refundConfirm;
		if (refundAmount <= 0 || refundAmount > refundConfirm.amount) {
			toast({
				title: "Invalid amount",
				description: "Refund amount must be greater than 0 and not more than the amount paid.",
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
	};

	const handlePayMilestone = async (milestone: JobMilestone) => {
		setProcessingMilestone(true);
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
						link: `/subcontractor/jobs/${id}`,
						jobId: id,
						callerProfileId: profile?.id,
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
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setProcessingMilestone(false);
		}
	};

	/** Sum of approved time log amounts for display and eligibility */
	function getApprovedTimeLogsTotal(
		logs: TimeLog[],
		hourlyRate: number,
	): number {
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
	}

	const handlePayHourly = async () => {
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
				title: "Payment released",
				description: `$${amount.toLocaleString()} paid for timesheets.`,
			});
			await fetchJobDetails();
		} catch (e: unknown) {
			logger.error("Error paying for timesheets:", e);
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Failed to pay",
				variant: "destructive",
			});
		} finally {
			setPayingHourly(false);
		}
	};

	// Site visit handlers
	const handleAcceptSiteVisit = async (
		requestId: string,
		acceptedDate: string,
		notes: string,
	) => {
		setProcessingSiteVisit(true);
		try {
			// Get the site visit request to find subcontractor
			const visitRequest = siteVisits.find((sv) => sv.id === requestId);

			const { error } = await supabase
				.from("site_visit_requests")
				.update({
					status: "accepted",
					accepted_date: acceptedDate,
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
						type: "site_visit_accepted",
						title: "Site Visit Confirmed! 📅",
						message: `Your site visit for "${job.title}" is confirmed for ${format(new Date(acceptedDate), "MMMM d, yyyy")}.`,
						link: `/subcontractor/jobs/${id}`,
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
	};

	const handleRejectSiteVisit = async (requestId: string, notes: string) => {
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
						link: `/subcontractor/jobs/${id}`,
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
	};

	// Time log handlers
	const handleApproveTimeLog = async (log: TimeLog) => {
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
					link: `/subcontractor/jobs/${id}`,
					jobId: id,
					callerProfileId: profile?.id,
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
	};

	const handleRejectTimeLog = async (log: TimeLog) => {
		setProcessingTimeLog(true);
		try {
			const { error } = await supabase
				.from("time_logs")
				.update({ status: "rejected" })
				.eq("id", log.id);

			if (error) throw error;

			// Notify subcontractor about rejection
			const subUserId = await getUserIdFromProfileId(log.subcontractor_id);
			if (subUserId && job) {
				await createNotification({
					userId: subUserId,
					type: "time_log_rejected",
					title: "Timesheet Needs Attention",
					message: `Your timesheet for "${job.title}" was not approved. Please contact the builder for details.`,
					link: `/subcontractor/jobs/${id}`,
					jobId: id,
					callerProfileId: profile?.id,
				});
			}

			toast({ title: "Time Rejected" });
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
	};

	const handleApproveHourlyJobCompletion = async () => {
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
						link: `/subcontractor/jobs/${id}`,
						jobId: id,
						callerProfileId: profile?.id,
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
	};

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
					<Link href={"/builder/jobs" as const}>Back to Jobs</Link>
				</Button>
			</div>
		);
	}

	const pendingBids = bids.filter((b) => b.status === "pending");
	const acceptedBid = bids.find((b) => b.status === "accepted");

	return (
		<>
			<div className="space-y-6">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<Button
						variant="ghost"
						onClick={() =>
							router.push("/builder/jobs" as Parameters<typeof router.push>[0])
						}
						className="w-fit gap-2"
					>
						<ArrowLeft className="h-4 w-4" /> Back to Jobs
					</Button>
					<div className="flex flex-wrap gap-2">
						{profile &&
							(job.status === "open" || job.status === "in_progress") && (
								<TrustSafetyActions
									jobId={job.id}
									jobTitle={job.title}
									jobStatus={job.status}
									currentUserProfileId={profile.id}
									currentUserRole="builder"
									otherPartyProfileId={acceptedBid?.subcontractor_id}
									otherPartyName={
										acceptedBid?.subcontractor?.full_name ||
										acceptedBid?.subcontractor?.company_name ||
										""
									}
									hasPaidMilestones={milestones.some(
										(m) => m.status === "paid",
									)}
									onJobCancelled={() =>
										router.push(
											"/builder/jobs" as Parameters<typeof router.push>[0],
										)
									}
									onIssueReported={fetchJobDetails}
								/>
							)}
						<Button variant="outline" asChild className="min-h-[44px] sm:min-h-0">
							<Link href={`/builder/jobs/${id}/edit`}>Edit Job</Link>
						</Button>
					</div>
				</div>

				<Tabs defaultValue="overview" className="space-y-4">
					<div className="overflow-x-auto">
						<TabsList className="inline-flex w-full min-w-fit">
							<TabsTrigger value="overview" className="shrink-0">Overview</TabsTrigger>
							<TabsTrigger value="job-history" className="shrink-0">Job history</TabsTrigger>
						</TabsList>
					</div>
					<TabsContent value="overview" className="mt-4">
				<div className="grid gap-6 lg:grid-cols-3">
					<div className="space-y-6 lg:col-span-2">
						<Card>
							<CardHeader>
								<div className="flex items-start justify-between">
									<div>
										<CardTitle className="text-2xl">{job.title}</CardTitle>
										<CardDescription className="mt-2 flex items-center gap-2">
											<Badge variant="secondary">
												{TRADE_TYPE_LABELS[job.trade_type]}
											</Badge>
											<Badge
												variant={
													job.status === "open"
														? "default"
														: job.status === "in_progress"
															? "secondary"
															: "outline"
												}
											>
												{job.status.charAt(0).toUpperCase() +
													job.status.slice(1).replace("_", " ")}
											</Badge>
										</CardDescription>
									</div>
								</div>
							</CardHeader>
							<CardContent className="space-y-6">
								<div>
									<h3 className="mb-2 font-semibold">Description</h3>
									<p className="whitespace-pre-wrap text-muted-foreground">
										{job.description}
									</p>
								</div>

								<div className="grid gap-4 sm:grid-cols-2">
									<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
										<MapPin className="h-5 w-5 text-primary" />
										<div>
											<p className="text-muted-foreground text-sm">Location</p>
											<p className="font-medium">
												{job.suburb ? `${job.suburb}, ` : ""}
												{job.state || job.location}
											</p>
										</div>
									</div>

									{job.start_date && (
										<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
											<Calendar className="h-5 w-5 text-primary" />
											<div>
												<p className="text-muted-foreground text-sm">
													Start Date
												</p>
												<p className="font-medium">
													{format(new Date(job.start_date), "dd MMM yyyy")}
												</p>
											</div>
										</div>
									)}

									{job.insurance_required && (
										<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
											<Shield className="h-5 w-5 text-primary" />
											<div>
												<p className="text-muted-foreground text-sm">
													Insurance
												</p>
												<p className="font-medium">Required</p>
											</div>
										</div>
									)}
								</div>
							</CardContent>
						</Card>

						{/* Milestones Section - Show only for fixed-price jobs with accepted bid */}
						{acceptedBid &&
							acceptedBid.pricing_type !== "hourly" &&
							milestones.length > 0 && (
								<Card>
									<CardHeader>
										<CardTitle className="text-lg">
											Payment Milestones
										</CardTitle>
										<CardDescription>
											Review completed work and release payments for{" "}
											{acceptedBid.subcontractor.full_name}. You have 48 hours
											to approve or dispute each milestone.
										</CardDescription>
									</CardHeader>
									<CardContent>
										<MilestoneList
											milestones={milestones}
											userType="builder"
											onApprove={handleApproveMilestone}
											onDispute={handleDisputeMilestone}
											onPay={handlePayMilestone}
											onRefund={handleRefundMilestone}
											loading={processingMilestone}
										/>
									</CardContent>
								</Card>
							)}

						{/* Time Logs Section - Show for accepted hourly jobs */}
						{acceptedBid &&
							(acceptedBid as any).pricing_type === "hourly" &&
							(acceptedBid as any).hourly_rate && (
								<div className="space-y-4">
									{job.status === "in_progress" &&
										completionRequest?.status === "requested" && (
											<Card>
												<CardHeader>
													<CardTitle className="text-lg">
														Job marked complete
													</CardTitle>
													<CardDescription>
														The subcontractor marked this hourly job as
														complete. Approve any pending timesheets, then close
														out the job.
													</CardDescription>
												</CardHeader>
												<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
													<div className="text-muted-foreground text-sm">
														{timeLogs.some((l) => l.status === "pending")
															? "There are timesheets still awaiting your approval."
															: "All timesheets are approved."}
													</div>
													<Button
														onClick={handleApproveHourlyJobCompletion}
														disabled={
															approvingCompletion ||
															timeLogs.some((l) => l.status === "pending")
														}
													>
														{approvingCompletion
															? "Completing…"
															: "Complete Job"}
													</Button>
												</CardContent>
											</Card>
										)}

									{/* Pay for timesheets - when job completed and approved total > 0 */}
									{job.status === "completed" &&
										getApprovedTimeLogsTotal(
											timeLogs,
											(acceptedBid as any).hourly_rate,
										) > 0 && (
											<Card>
												<CardHeader>
													<CardTitle className="text-lg">
														Pay for timesheets
													</CardTitle>
													<CardDescription>
														{(() => {
															const state = getHourlyPaymentDisplayState(
																hourlyPaymentIntent?.status,
															);
															const messages: Record<
																typeof state,
																string
															> = {
																paid: "Timesheets have been paid.",
																refunded: "Payment was refunded.",
																partially_refunded:
																	"Payment was partially refunded.",
																disputed: "Payment is disputed.",
																needs_payment:
																	"Release payment for approved timesheets to the subcontractor.",
																other:
																	"Release payment for approved timesheets to the subcontractor.",
															};
															return messages[state];
														})()}
													</CardDescription>
												</CardHeader>
												<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
													<div className="text-muted-foreground text-sm">
														<span className="font-semibold text-foreground">
															$
															{getApprovedTimeLogsTotal(
																timeLogs,
																(acceptedBid as any).hourly_rate,
															).toLocaleString()}
														</span>{" "}
														approved total
													</div>
													<div className="flex gap-2">
														{hourlyPaymentIntent &&
														canRefundPaymentIntent(hourlyPaymentIntent.status) &&
														(refundableRemainingByStripePiId[
															hourlyPaymentIntent.stripe_payment_intent_id
														] ?? 1) > 0 ? (
															<Button
																variant="outline"
																onClick={handleRefundHourly}
																disabled={refunding}
															>
																Refund
															</Button>
														) : null}
														{canShowPayForPayment(
															hourlyPaymentIntent?.status,
														) && (
															<Button
																onClick={handlePayHourly}
																disabled={payingHourly}
															>
																{payingHourly
																	? "Processing…"
																	: "Pay for timesheets"}
															</Button>
														)}
													</div>
												</CardContent>
											</Card>
										)}

									<TimeLogList
										logs={timeLogs}
										hourlyRate={(acceptedBid as any).hourly_rate}
										userType="builder"
										onApprove={handleApproveTimeLog}
										onReject={handleRejectTimeLog}
										loading={processingTimeLog}
									/>
								</div>
							)}

						{/* Variations Section - Show for in-progress jobs */}
						{job.status === "in_progress" && acceptedBid && (
							<Card>
								<CardHeader>
									<div className="flex items-center justify-between">
										<div>
											<CardTitle className="flex items-center gap-2 text-lg">
												<FileEdit className="h-5 w-5" />
												Variations & Change Orders
											</CardTitle>
											<CardDescription>
												Request scope changes or approve variation requests from
												the subcontractor
											</CardDescription>
										</div>
										<Button onClick={() => setVariationDialogOpen(true)}>
											Request Variation
										</Button>
									</div>
								</CardHeader>
								<CardContent className="space-y-4">
									{variations.length > 0 && (
										<VariationSummary
											variations={variations}
											originalTotal={acceptedBid.amount}
											currentTotal={
												acceptedBid.amount + (job.variation_total || 0)
											}
										/>
									)}
									<VariationList
										variations={variations}
										currentUserId={profile!.id}
										jobTitle={job.title}
										isBuilder={true}
										onRefresh={fetchJobDetails}
									/>
								</CardContent>
							</Card>
						)}

						{/* Review Prompt - Show when job is completed */}
						{job.status === "completed" && acceptedBid && (
							<ReviewPromptCard
								jobId={job.id}
								jobTitle={job.title}
								otherPartyName={acceptedBid.subcontractor.full_name}
								userType="builder"
								hasSubmittedReview={!!myReview}
								isReviewVisible={myReview?.is_visible ?? false}
								otherPartySubmitted={!!otherReview}
							/>
						)}

						{/* Escalation Banner - Show for in-progress jobs */}
						{job.status === "in_progress" && acceptedBid && (
							<EscalationBanner issueType="dispute" />
						)}

						{/* Stripe (cardholder) payment disputes */}
						<StripeDisputesCard jobId={id} role="builder" />

						{/* Site Visit Requests Section */}
						{siteVisits.length > 0 && (
							<Card>
								<CardHeader>
									<CardTitle className="flex items-center gap-2 text-lg">
										<Calendar className="h-5 w-5" />
										Site Visit Requests (
										{siteVisits.filter((v) => v.status === "pending").length}{" "}
										pending)
									</CardTitle>
									<CardDescription>
										Subcontractors want to inspect the site before bidding
									</CardDescription>
								</CardHeader>
								<CardContent className="space-y-4">
									{siteVisits.map((visit) => (
										<BuilderSiteVisitCard
											key={visit.id}
											request={visit}
											onAccept={handleAcceptSiteVisit}
											onReject={handleRejectSiteVisit}
											loading={processingSiteVisit}
										/>
									))}
								</CardContent>
							</Card>
						)}

						<Card>
							<CardHeader>
								<CardTitle className="text-lg">Bids ({bids.length})</CardTitle>
							</CardHeader>
							<CardContent>
								{bids.length === 0 ? (
									<p className="py-8 text-center text-muted-foreground">
										No bids received yet
									</p>
								) : (
									<div className="space-y-4">
										{acceptedBid && (
											<div className="rounded-lg border-2 border-primary bg-primary/5 p-4">
												<div className="mb-3 flex items-center justify-between">
													<div className="flex items-center gap-2">
														<Check className="h-5 w-5 text-primary" />
														<span className="font-semibold text-primary">
															Accepted Bid
														</span>
													</div>
												</div>
												<BidCard
													bid={acceptedBid}
													jobId={id}
													isAccepted
													rating={subcontractorRatings.get(
														acceptedBid.subcontractor_id,
													)}
												/>
											</div>
										)}

										{pendingBids.length > 0 && (
											<div className="space-y-3">
												<div className="flex flex-wrap items-center justify-between gap-2">
													<h4 className="font-medium text-muted-foreground">
														Pending Bids
													</h4>
													{pendingBids.length >= 2 && (
														<Button
															variant="outline"
															size="sm"
															onClick={() => setCompareDialogOpen(true)}
														>
															Compare Bids
														</Button>
													)}
												</div>
												{pendingBids.map((bid) => (
													<BidCard
														key={bid.id}
														bid={bid}
														jobId={id}
														onAccept={handleAcceptBid}
														onReject={() => handleRejectBid(bid.id)}
														showActions={job.status === "open"}
														rating={subcontractorRatings.get(
															bid.subcontractor_id,
														)}
													/>
												))}
											</div>
										)}

										{bids.filter((b) => b.status === "rejected").length > 0 && (
											<div className="space-y-3">
												<h4 className="font-medium text-muted-foreground">
													Rejected Bids
												</h4>
												{bids
													.filter((b) => b.status === "rejected")
													.map((bid) => (
														<BidCard
															key={bid.id}
															bid={bid}
															jobId={id}
															isRejected
															rating={subcontractorRatings.get(
																bid.subcontractor_id,
															)}
														/>
													))}
											</div>
										)}

										{bids.filter((b) => b.status === "withdrawn").length >
											0 && (
											<div className="space-y-3">
												<h4 className="font-medium text-muted-foreground">
													Withdrawn Bids
												</h4>
												{bids
													.filter((b) => b.status === "withdrawn")
													.map((bid) => (
														<BidCard
															key={bid.id}
															bid={bid}
															jobId={id}
															isWithdrawn
															rating={subcontractorRatings.get(
																bid.subcontractor_id,
															)}
														/>
													))}
											</div>
										)}
									</div>
								)}
							</CardContent>
						</Card>
					</div>

					<div className="space-y-6">
						<Card>
							<CardHeader>
								<CardTitle className="text-lg">Job Statistics</CardTitle>
							</CardHeader>
							<CardContent className="space-y-4">
								<div className="flex items-center justify-between">
									<span className="text-muted-foreground">Total Bids</span>
									<span className="font-semibold">{bids.length}</span>
								</div>
								<div className="flex items-center justify-between">
									<span className="text-muted-foreground">Pending</span>
									<span className="font-semibold">{pendingBids.length}</span>
								</div>
								<div className="flex items-center justify-between">
									<span className="text-muted-foreground">Posted</span>
									<span className="font-semibold">
										{formatDistanceToNow(new Date(job.created_at), {
											addSuffix: true,
										})}
									</span>
								</div>
								{acceptedBid?.pricing_type !== "hourly" &&
									milestones.length > 0 && (
										<>
											<div className="mt-4 border-t pt-4">
												<div className="flex items-center justify-between">
													<span className="text-muted-foreground">
														Milestones
													</span>
													<span className="font-semibold">
														{milestones.length}
													</span>
												</div>
											</div>
											<div className="flex items-center justify-between">
												<span className="text-muted-foreground">Net paid</span>
												<span className="font-semibold text-green-600">
													$
													{Object.values(refundableRemainingByStripePiId)
														.reduce((sum, v) => sum + v, 0)
														.toLocaleString()}
												</span>
											</div>
										</>
									)}
								{acceptedBid?.pricing_type === "hourly" &&
									timeLogs.length > 0 && (
										<>
											<div className="mt-4 border-t pt-4">
												<div className="flex items-center justify-between">
													<span className="text-muted-foreground">
														Time Logs
													</span>
													<span className="font-semibold">
														{timeLogs.length}
													</span>
												</div>
											</div>
											<div className="flex items-center justify-between">
												<span className="text-muted-foreground">
													Approved $
												</span>
												<span className="font-semibold text-green-600">
													$
													{timeLogs
														.filter((l) => l.status === "approved")
														.reduce((sum, l) => {
															if (l.total_amount != null)
																return sum + l.total_amount;
															if (Array.isArray(l.worker_details)) {
																return (
																	sum +
																	(l.worker_details as any[]).reduce(
																		(s, w) =>
																			s + (w.rate || 0) * (w.hours || 0),
																		0,
																	)
																);
															}
															return (
																sum +
																l.hours_worked * (acceptedBid?.hourly_rate || 0)
															);
														}, 0)
														.toLocaleString()}
												</span>
											</div>
											{hourlyPaymentIntent && (
												<div className="flex items-center justify-between">
													<span className="text-muted-foreground">
														Paid (net)
													</span>
													<span className="font-semibold text-green-600">
														$
														{(
															refundableRemainingByStripePiId[
																hourlyPaymentIntent.stripe_payment_intent_id
															] ?? 0
														).toLocaleString()}
													</span>
												</div>
											)}
										</>
									)}
							</CardContent>
						</Card>
					</div>
				</div>
					</TabsContent>
					<TabsContent value="job-history" className="mt-4">
						{pendingRefundRequestsCount > 0 && (
							<Alert className="mb-4">
								<AlertTitle>
									{pendingRefundRequestsCount === 1
										? "1 refund request"
										: `${pendingRefundRequestsCount} refund requests`}
								</AlertTitle>
								<AlertDescription className="flex flex-wrap items-center gap-2 mt-1">
									<span>
										A subcontractor has requested a refund. Review and respond below.
									</span>
									<Button
										size="sm"
										onClick={() => setRefundRequestsDialogOpen(true)}
									>
										View and respond
									</Button>
								</AlertDescription>
							</Alert>
						)}
						<Card>
							<CardHeader>
								<CardTitle>Job history</CardTitle>
								<CardDescription>
									Chronological activity for this job: creation, bids, milestones, payments, refunds, and more.
								</CardDescription>
							</CardHeader>
							<CardContent>
								<JobHistoryTable
									entries={jobHistoryEntries}
									loading={jobHistoryLoading}
								/>
							</CardContent>
						</Card>
					</TabsContent>
				</Tabs>
			</div>

			{selectedBid && (
				<MilestoneSetupDialog
					open={milestoneDialogOpen}
					onOpenChange={(open) => {
						setMilestoneDialogOpen(open);
						if (!open) setSelectedBid(null);
					}}
					totalAmount={selectedBid.amount}
					onConfirm={handleCreateMilestones}
					subcontractorName={selectedBid.subcontractor.full_name}
				/>
			)}

			{acceptedBid && profile && (
				<VariationRequestDialog
					open={variationDialogOpen}
					onOpenChange={setVariationDialogOpen}
					jobId={job.id}
					jobTitle={job.title}
					requesterId={profile.id}
					otherPartyId={acceptedBid.subcontractor_id}
					currentTotal={acceptedBid.amount + (job.variation_total || 0)}
					milestones={milestones.map((m) => ({
						id: m.id,
						title: m.title,
						amount: m.amount,
						order_index: m.order_index,
					}))}
					onSuccess={fetchJobDetails}
				/>
			)}

			<TenderComparisonDialog
				open={compareDialogOpen}
				onOpenChange={setCompareDialogOpen}
				bids={bids}
				ratings={subcontractorRatings}
				insuranceRequired={job?.insurance_required ?? undefined}
			/>

			{job && (
				<RefundRequestsDialog
					jobId={job.id}
					open={refundRequestsDialogOpen}
					onOpenChange={setRefundRequestsDialogOpen}
					onSuccess={() => {
						fetchPendingRefundRequests();
						fetchJobDetails();
					}}
				/>
			)}

			{/* Refund confirmation */}
			<AlertDialog
				open={!!refundConfirm}
				onOpenChange={(open) => !open && setRefundConfirm(null)}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Refund this payment?</AlertDialogTitle>
						<AlertDialogDescription asChild>
							<span>
								{refundConfirm && (
									<>
										Refund for &quot;{refundConfirm.label}&quot;. Amount paid: $
										{refundConfirm.amount.toLocaleString()}.
									</>
								)}
							</span>
						</AlertDialogDescription>
					</AlertDialogHeader>
					{refundConfirm && (
						<div className="space-y-4 py-2">
							<RadioGroup
								value={
									refundConfirm.refundAmount >= refundConfirm.amount
										? "full"
										: "partial"
								}
								onValueChange={(value) => {
									setRefundConfirm((prev) =>
										prev
											? {
													...prev,
													refundAmount:
														value === "full"
															? prev.amount
															: Math.max(
																	0.01,
																	Math.round((prev.amount * 0.5) * 100) / 100,
																),
												}
											: null,
									);
								}}
								className="flex flex-col gap-3"
							>
								<div className="flex items-center gap-2">
									<RadioGroupItem value="full" id="refund-full" />
									<Label htmlFor="refund-full" className="font-normal cursor-pointer">
										Full refund ($
										{refundConfirm.amount.toLocaleString()})
									</Label>
								</div>
								<div className="flex items-center gap-2">
									<RadioGroupItem value="partial" id="refund-partial" />
									<Label htmlFor="refund-partial" className="font-normal cursor-pointer">
										Partial refund
									</Label>
								</div>
							</RadioGroup>
							{refundConfirm.refundAmount < refundConfirm.amount && (
								<div className="space-y-2 pl-6">
									<Label htmlFor="refund-amount">Refund amount ($)</Label>
									<Input
										id="refund-amount"
										type="number"
										step="0.01"
										min={0.01}
										max={refundConfirm.amount}
										value={
											refundConfirm.refundAmount <= 0
												? ""
												: refundConfirm.refundAmount
												}
										onChange={(e) => {
											const raw = e.target.value;
											const num = parseFloat(raw);
											setRefundConfirm((prev) =>
												prev
													? {
															...prev,
															refundAmount:
																raw === "" || Number.isNaN(num)
																	? 0
																	: Math.min(
																			Math.max(0.01, num),
																			prev.amount,
																		),
														}
													: null,
											);
										}}
										placeholder="0.00"
										className="w-full max-w-48"
									/>
								</div>
							)}
						</div>
					)}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={refunding}>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={(e) => {
								e.preventDefault();
								confirmRefund();
							}}
							disabled={
								refunding ||
								!refundConfirm ||
								refundConfirm.refundAmount <= 0 ||
								refundConfirm.refundAmount > refundConfirm.amount
							}
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
						>
							{refunding ? "Processing…" : "Refund"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}

function BidCard({
	bid,
	jobId,
	onAccept,
	onReject,
	showActions = false,
	isAccepted = false,
	isRejected = false,
	isWithdrawn = false,
	rating,
}: {
	bid: BidWithSubcontractor;
	jobId?: string;
	onAccept?: (bid: BidWithSubcontractor) => void;
	onReject?: () => void;
	showActions?: boolean;
	isAccepted?: boolean;
	isRejected?: boolean;
	isWithdrawn?: boolean;
	rating?: { avgRating: number; totalReviews: number };
}) {
	const router = useRouter();
	const { startConversation } = useStartConversation();
	const subProfile = bid.subcontractor.subcontractor_profile?.[0];
	const [expanded, setExpanded] = useState(false);

	const handleMessage = async () => {
		const conversationId = await startConversation(bid.subcontractor_id, jobId);
		if (conversationId) {
			router.push(
				`/builder/messages?conversation=${conversationId}` as Parameters<
					typeof router.push
				>[0],
			);
		}
	};

	return (
		<Card
			className={`border-border p-3 transition-all sm:p-4 ${isRejected || isWithdrawn ? "opacity-60" : ""} ${isAccepted ? "bg-accent/5 ring-2 ring-accent/50" : ""}`}
		>
			{isWithdrawn && (
				<Badge variant="outline" className="mb-2 text-muted-foreground text-xs">
					Withdrawn
				</Badge>
			)}

			{/* Compact Header - Always Visible */}
			<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div className="min-w-0 flex-1">
					{/* Name Row with Rating */}
					<div className="mb-1 flex flex-wrap items-center gap-1.5 sm:gap-2">
						<SubcontractorProfileDialog
							profileId={bid.subcontractor_id}
							profileName={bid.subcontractor.full_name}
							companyName={bid.subcontractor.company_name}
							trigger={
								<button className="max-w-[180px] truncate text-left font-medium text-foreground text-sm transition-colors hover:text-primary hover:underline sm:max-w-none sm:text-base">
									{bid.subcontractor.full_name}
								</button>
							}
						/>
						<div className="flex items-center gap-1 text-amber-500">
							<Star className="h-3 w-3 fill-current" />
							<span className="text-xs">
								{rating?.avgRating?.toFixed(1) || "—"}
							</span>
						</div>
						{rating && rating.totalReviews > 0 && (
							<span className="text-muted-foreground text-xs">
								({rating.totalReviews})
							</span>
						)}
						{(!rating || rating.totalReviews === 0) && (
							<Badge variant="secondary" className="px-1.5 py-0 text-xs">
								New
							</Badge>
						)}
						{isAccepted && (
							<Badge className="border-accent/20 bg-accent/10 text-accent text-xs">
								Accepted
							</Badge>
						)}
					</div>

					{/* Company Name */}
					{bid.subcontractor.company_name && (
						<p className="mb-2 truncate text-muted-foreground text-xs sm:text-sm">
							{bid.subcontractor.company_name}
						</p>
					)}

					{/* Price & Days - Compact Row */}
					<div className="flex items-center gap-3 text-xs sm:gap-4 sm:text-sm">
						{subProfile?.is_gst_registered ? (
							<span className="font-semibold text-foreground">
								{formatCurrency(
									calculateGST(bid.amount, bid.is_gst_inclusive ?? true, true)
										.incGst,
								)}
								<span className="ml-1 font-normal text-muted-foreground">
									(inc GST)
								</span>
							</span>
						) : (
							<span className="font-semibold text-foreground">
								{formatCurrency(bid.amount)}
							</span>
						)}
						{bid.estimated_days && (
							<span className="flex items-center gap-1 text-muted-foreground">
								<Clock className="h-3 w-3" />
								{bid.estimated_days} days
							</span>
						)}
					</div>
				</div>

				{/* Action Buttons */}
				<div className="flex gap-2 sm:ml-4">
					<Button
						size="sm"
						variant="outline"
						className="h-8 flex-1 text-xs sm:flex-none"
						onClick={() => setExpanded(!expanded)}
					>
						{expanded ? "Hide" : "View"}
					</Button>
					{showActions && (
						<button
							type="button"
							className="inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 font-medium text-white text-xs transition-colors hover:bg-emerald-700 sm:flex-none"
							onClick={(e) => {
								e.preventDefault();
								e.stopPropagation();
								onAccept?.(bid);
							}}
						>
							<CheckCircle className="mr-1 h-3 w-3" />
							Accept
						</button>
					)}
				</div>
			</div>

			{/* Expanded Details */}
			{expanded && (
				<div className="mt-3 space-y-3 border-border border-t pt-3">
					{/* Message */}
					{bid.message && (
						<p className="text-muted-foreground text-sm">{bid.message}</p>
					)}

					{/* GST Details */}
					{subProfile?.is_gst_registered && (
						<div className="flex items-center gap-2">
							<GSTBreakdownDisplay
								breakdown={calculateGST(
									bid.amount,
									bid.is_gst_inclusive ?? true,
									true,
								)}
								compact
							/>
							<GSTRegistrationBadge isRegistered={true} showTooltip={false} />
						</div>
					)}

					{/* Proposed Milestones - Fixed Price */}
					{bid.pricing_type !== "hourly" &&
						bid.bid_milestones &&
						bid.bid_milestones.length > 0 && (
							<div className="border-border/50 border-t pt-2">
								<ProposedMilestonesList
									milestones={bid.bid_milestones}
									totalAmount={bid.amount}
								/>
							</div>
						)}

					{/* Hourly Rate Info */}
					{bid.pricing_type === "hourly" && bid.hourly_rate && (
						<div className="space-y-1 rounded-lg bg-secondary/50 p-3 text-sm">
							<div className="flex items-center gap-2">
								<Clock className="h-4 w-4 text-muted-foreground" />
								<span className="font-medium">${bid.hourly_rate}/hr</span>
								{(bid as any).estimated_workers &&
									(bid as any).estimated_workers > 1 && (
										<span className="text-muted-foreground">
											× {(bid as any).estimated_workers} workers
										</span>
									)}
							</div>
							{bid.estimated_hours && (
								<div className="text-muted-foreground text-xs">
									Est. {bid.estimated_hours} hours
									{(bid as any).estimated_workers > 1
										? ` × ${(bid as any).estimated_workers} workers = ${bid.estimated_hours * ((bid as any).estimated_workers || 1)} total worker-hours`
										: ""}
								</div>
							)}
							<div className="border-border/50 border-t pt-1 font-medium text-xs">
								Estimate: $
								{(
									bid.hourly_rate *
									(bid.estimated_hours || 0) *
									((bid as any).estimated_workers || 1)
								).toLocaleString()}
							</div>
						</div>
					)}

					{/* Experience Badges */}
					{subProfile && (
						<div className="flex flex-wrap gap-2 text-xs">
							{subProfile.years_experience && (
								<Badge variant="outline">
									{subProfile.years_experience} yrs exp
								</Badge>
							)}
						</div>
					)}

					{/* Action Row */}
					<div className="flex items-center justify-between pt-2">
						<span className="text-muted-foreground text-xs">
							{formatDistanceToNow(new Date(bid.created_at), {
								addSuffix: true,
							})}
						</span>
						<div className="flex gap-2">
							<Button
								size="sm"
								variant="outline"
								className="h-8 text-xs"
								onClick={handleMessage}
							>
								<MessageSquare className="mr-1 h-3 w-3" /> Message
							</Button>
							{showActions && (
								<AlertDialog>
									<AlertDialogTrigger asChild>
										<Button
											size="sm"
											className="h-8 bg-red-600 text-white text-xs hover:bg-red-700"
										>
											<XCircle className="mr-1 h-3 w-3" /> Reject
										</Button>
									</AlertDialogTrigger>
									<AlertDialogContent>
										<AlertDialogHeader>
											<AlertDialogTitle>Reject this bid?</AlertDialogTitle>
											<AlertDialogDescription>
												Are you sure you want to reject the bid from{" "}
												<strong>{bid.subcontractor.full_name}</strong>? They
												will be notified that their bid was not accepted.
											</AlertDialogDescription>
										</AlertDialogHeader>
										<AlertDialogFooter>
											<AlertDialogCancel>Cancel</AlertDialogCancel>
											<AlertDialogAction
												className="bg-red-600 text-white hover:bg-red-700"
												onClick={onReject}
											>
												Yes, Reject Bid
											</AlertDialogAction>
										</AlertDialogFooter>
									</AlertDialogContent>
								</AlertDialog>
							)}
						</div>
					</div>
				</div>
			)}
		</Card>
	);
}

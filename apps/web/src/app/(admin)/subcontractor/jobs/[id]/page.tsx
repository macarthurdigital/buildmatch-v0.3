"use client";
import { format } from "date-fns";
import {
	ArrowLeft,
	Building,
	Calendar,
	Clock,
	DollarSign,
	FileEdit,
	FileText,
	Image as ImageIcon,
	MapPin,
	MessageSquare,
	Shield,
	Upload,
	X,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import MilestoneCompleteDialog from "@/components/milestones/MilestoneCompleteDialog";
import MilestoneList, {
	type JobMilestone,
} from "@/components/milestones/MilestoneList";
import ProposedMilestonesForm, {
	type ProposedMilestone,
} from "@/components/milestones/ProposedMilestonesForm";
import PaymentHistoryTable from "@/components/payment-history/PaymentHistoryTable";
import PortalLayout from "@/components/portal/PortalLayout";
import BuilderProfileDialog from "@/components/profile/BuilderProfileDialog";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import ReviewPromptCard from "@/components/reviews/ReviewPromptCard";
import SiteVisitRequestDialog from "@/components/site-visits/SiteVisitRequestDialog";
import SiteVisitStatus, {
	type SiteVisitRequest,
} from "@/components/site-visits/SiteVisitStatus";
import TimeLogForm from "@/components/time-tracking/TimeLogForm";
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
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { GSTRegistrationBadge } from "@/components/ui/gst-breakdown";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	PayoutSummary,
	type PayoutSummaryBreakdownItem,
} from "@/components/ui/payout-summary";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import VariationList, {
	type JobVariation,
} from "@/components/variations/VariationList";
import { RefundRequestDialog } from "@/components/refunds/RefundRequestDialog";
import { RefundRequestsSection } from "@/components/refunds/RefundRequestsSection";
import VariationRequestDialog from "@/components/variations/VariationRequestDialog";
import VariationSummary from "@/components/variations/VariationSummary";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useJobPaymentHistory } from "@/hooks/useJobPaymentHistory";
import { toast as sonnerToast } from "sonner";
import { useStartConversation } from "@/hooks/useChat";
// Job attachments bucket is now public - no need for signed URLs
import { useProfileRating } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import { getCommissionRate } from "@/lib/commission";
import {
	calculateCommissionWithGST,
	calculateGST,
	formatCurrency,
} from "@/lib/gst";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import { canSubcontractorReceivePayments } from "@/lib/stripe-account";
import {
	type Bid,
	type Job,
	type Review,
	TRADE_TYPE_LABELS,
} from "@/lib/types";

export default function SubcontractorJobDetail() {
	const params = useParams();
	const id = typeof params.id === "string" ? params.id : params.id?.[0] || "";
	const router = useRouter();
	const { profile } = useAuth();
	const { startConversation } = useStartConversation();
	const [job, setJob] = useState<Job | null>(null);

	// Get builder rating
	const builderRating = useProfileRating(job?.builder_id);
	const [existingBid, setExistingBid] = useState<
		| (Bid & {
				pricing_type?: string;
				hourly_rate?: number;
				estimated_hours?: number;
		  })
		| null
	>(null);
	const [milestones, setMilestones] = useState<JobMilestone[]>([]);
	const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
	const [siteVisitRequest, setSiteVisitRequest] =
		useState<SiteVisitRequest | null>(null);
	const [completionRequest, setCompletionRequest] = useState<any | null>(null);
	const [requestingCompletion, setRequestingCompletion] = useState(false);
	const [submittingTimeLog, setSubmittingTimeLog] = useState(false);
	const [loading, setLoading] = useState(true);
	const [submitting, setSubmitting] = useState(false);
	const [bidAmount, setBidAmount] = useState("");
	const [bidMessage, setBidMessage] = useState("");
	const [inclusions, setInclusions] = useState("");
	const [exclusions, setExclusions] = useState("");
	const [estimatedDays, setEstimatedDays] = useState("");
	const [hasWorkedWithBuilder, setHasWorkedWithBuilder] = useState(false);
	const [swmsFile, setSwmsFile] = useState<File | null>(null);
	const [swmsUrl, setSwmsUrl] = useState<string | null>(null);
	const [uploadingSwms, setUploadingSwms] = useState(false);
	const [processingMilestone, setProcessingMilestone] = useState(false);
	const [signedImageUrls, setSignedImageUrls] = useState<string[]>([]);

	// Hourly rate state
	const [pricingType, setPricingType] = useState<"fixed" | "hourly">("fixed");
	const [hourlyRate, setHourlyRate] = useState("");
	const [estimatedHours, setEstimatedHours] = useState("");
	const [estimatedWorkers, setEstimatedWorkers] = useState("1");
	const [durationType, setDurationType] = useState<"hours" | "days" | "weeks">(
		"hours",
	);
	const [isGstInclusive, setIsGstInclusive] = useState(true);
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [completedJobsWithBuilder, setCompletedJobsWithBuilder] = useState(0);

	// Proposed milestones state
	const [proposedMilestones, setProposedMilestones] = useState<
		ProposedMilestone[]
	>([]);

	// Site visit state
	const [siteVisitDialogOpen, setSiteVisitDialogOpen] = useState(false);
	const [submittingSiteVisit, setSubmittingSiteVisit] = useState(false);

	// Review state
	const [myReview, setMyReview] = useState<Review | null>(null);
	const [otherReview, setOtherReview] = useState<Review | null>(null);

	// Confirmation dialog state
	const [showBidConfirmDialog, setShowBidConfirmDialog] = useState(false);
	const [showScopeSkipDialog, setShowScopeSkipDialog] = useState(false);

	// Milestone complete dialog state
	const [milestoneToComplete, setMilestoneToComplete] =
		useState<JobMilestone | null>(null);
	const [showMilestoneCompleteDialog, setShowMilestoneCompleteDialog] =
		useState(false);

	// Variations state
	const [variations, setVariations] = useState<JobVariation[]>([]);
	const [variationDialogOpen, setVariationDialogOpen] = useState(false);
	const [refundRequestDialogOpen, setRefundRequestDialogOpen] = useState(false);
	const { entries: paymentHistoryEntries, loading: paymentHistoryLoading } =
		useJobPaymentHistory(id);

	useEffect(() => {
		if (id) fetchJobDetails();
	}, [id, profile]);

	const fetchJobDetails = async () => {
		if (!id) return;
		try {
			// SECURITY: Only select public-safe fields from builder profile
			// Do NOT select: email, phone, abn, referred_by (sensitive fields)
			const { data: jobData } = await supabase
				.from("jobs")
				.select(
					"*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name, role)",
				)
				.eq("id", id)
				.maybeSingle();

			if (jobData) {
				setJob(jobData as Job);

				// Job attachments bucket is now public - use images directly
				if (jobData.images && jobData.images.length > 0) {
					setSignedImageUrls(jobData.images);
				}
			}

			if (profile && jobData) {
				// Fetch subcontractor's GST registration status
				const { data: subProfile } = await supabase
					.from("subcontractor_profiles")
					.select("is_gst_registered")
					.eq("profile_id", profile.id)
					.maybeSingle();

				if (subProfile) {
					setIsGstRegistered((subProfile as any).is_gst_registered || false);
				}

				// Count how many completed jobs this subcontractor has with this builder (repeat tier at 3+)
				const { data: previousJobs } = await supabase
					.from("bids")
					.select("id, job:jobs!inner(builder_id, status)")
					.eq("subcontractor_id", profile.id)
					.eq("status", "accepted");

				if (previousJobs) {
					const completedCount = previousJobs.filter(
						(bid: any) =>
							bid.job?.builder_id === jobData.builder_id &&
							bid.job?.status === "completed",
					).length;
					setCompletedJobsWithBuilder(completedCount);
					setHasWorkedWithBuilder(completedCount > 0);
				}

				// Fetch existing site visit request
				const { data: visitData } = await supabase
					.from("site_visit_requests")
					.select("*")
					.eq("job_id", id)
					.eq("subcontractor_id", profile.id)
					.maybeSingle();

				if (visitData) {
					setSiteVisitRequest(visitData as SiteVisitRequest);
				}

				const { data: bidData } = await supabase
					.from("bids")
					.select("*")
					.eq("job_id", id)
					.eq("subcontractor_id", profile.id)
					.maybeSingle();

				// Only set existing bid if it's not withdrawn (allows re-bidding)
				if (bidData && bidData.status !== "withdrawn") {
					const bid = bidData as any;
					setExistingBid(bid);
					setBidAmount(bid.amount.toString());
					setBidMessage(bid.message || "");
					setInclusions(bid.inclusions ?? "");
					setExclusions(bid.exclusions ?? "");
					setEstimatedDays(bid.estimated_days?.toString() || "");
					setSwmsUrl(bid.swms_url || null);
					setPricingType(bid.pricing_type || "fixed");
					setHourlyRate(bid.hourly_rate?.toString() || "");
					setEstimatedHours(bid.estimated_hours?.toString() || "");
					setIsGstInclusive((bid as any).is_gst_inclusive ?? true);

					// Fetch proposed milestones for this bid
					const { data: bidMilestonesData } = await supabase
						.from("bid_milestones")
						.select("*")
						.eq("bid_id", bid.id)
						.order("order_index", { ascending: true });

					if (bidMilestonesData && bidMilestonesData.length > 0) {
						setProposedMilestones(
							bidMilestonesData.map((m: any) => ({
								id: m.id,
								title: m.title,
								description: m.description || "",
								amount: m.amount,
								order_index: m.order_index,
							})),
						);
					}

					// Fetch milestones if bid is accepted
					if (bidData.status === "accepted") {
						const { data: milestonesData } = await supabase
							.from("job_milestones")
							.select("*")
							.eq("job_id", id)
							.order("order_index", { ascending: true });

						if (milestonesData) setMilestones(milestonesData as JobMilestone[]);

						// Fetch time logs for hourly jobs
						if (bid.pricing_type === "hourly") {
							const { data: timeLogsData } = await supabase
								.from("time_logs")
								.select("*")
								.eq("bid_id", bid.id)
								.order("work_date", { ascending: false });

							if (timeLogsData) setTimeLogs(timeLogsData as TimeLog[]);

							// Fetch job completion request (hourly jobs only)
							const { data: completionData } = await supabase
								.from("job_completion_requests")
								.select("*")
								.eq("job_id", id)
								.maybeSingle();
							setCompletionRequest(completionData || null);
						}
					}
				}
			}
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

			// Fetch variations for this job (only if bid is accepted)
			if (profile) {
				const { data: variationsData } = await supabase
					.from("job_variations")
					.select(
						"*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)",
					)
					.eq("job_id", id)
					.order("created_at", { ascending: false });

				if (variationsData) setVariations(variationsData as JobVariation[]);
			}
		} catch (error) {
			logger.error("Error fetching job:", error);
			toast({
				title: "Error",
				description: "Failed to load job details",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const handleRequestHourlyJobCompletion = async () => {
		if (!profile || !id || !job) return;
		if (
			!existingBid ||
			existingBid.status !== "accepted" ||
			existingBid.pricing_type !== "hourly"
		)
			return;

		setRequestingCompletion(true);
		try {
			const { data, error } = await supabase
				.from("job_completion_requests")
				.upsert(
					{
						job_id: id,
						subcontractor_id: profile.id,
						status: "requested",
						requested_at: new Date().toISOString(),
					} as any,
					{ onConflict: "job_id" },
				)
				.select("*")
				.maybeSingle();

			if (error) throw error;
			setCompletionRequest(data || null);

			const builderUserId = await getUserIdFromProfileId(job.builder_id);
			if (builderUserId) {
				await createNotification({
					userId: builderUserId,
					type: "job_completion_requested",
					title: "Job marked complete",
					message: `The subcontractor marked "${job.title}" as complete. Please approve the final timesheets and close out the job.`,
					link: `/builder/jobs/${id}`,
					jobId: id,
					callerProfileId: profile.id,
				});
			}

			toast({
				title: "Sent to builder",
				description:
					"The builder has been notified to approve and close out the job.",
			});
		} catch (e: any) {
			logger.error("Failed to request hourly job completion", e);
			toast({
				title: "Error",
				description: e.message || "Could not send completion request",
				variant: "destructive",
			});
		} finally {
			setRequestingCompletion(false);
		}
	};

	// Calculate commission rate and amounts based on pricing type and bid value
	const hourlyRateNum = Number.parseFloat(hourlyRate) || 0;
	const estimatedHoursNum = Number.parseFloat(estimatedHours) || 0;
	const estimatedWorkersNum = Number.parseInt(estimatedWorkers) || 1;

	// Convert duration to total hours for calculation
	const durationMultiplier =
		durationType === "weeks" ? 40 : durationType === "days" ? 8 : 1;
	const totalEstimatedHours = estimatedHoursNum * durationMultiplier;
	const totalEstimatedAmount =
		hourlyRateNum * totalEstimatedHours * estimatedWorkersNum;

	const bidAmountNum =
		pricingType === "hourly"
			? totalEstimatedAmount
			: Number.parseFloat(bidAmount) || 0;

	// Calculate GST breakdown for the bid amount
	const gstBreakdown = calculateGST(
		bidAmountNum,
		isGstInclusive,
		isGstRegistered,
	);

	// Commission tiers (with optional referral discount multiplier on the next job)
	const commissionRule = getCommissionRate({
		amountExGst: gstBreakdown.exGst,
		completedJobsWithBuilder,
		discountMultiplier: profile?.next_commission_discount_multiplier ?? null,
	});
	const commissionRate = commissionRule.finalRate;
	const commissionCalc = calculateCommissionWithGST(
		gstBreakdown.exGst,
		commissionRate,
	);

	// Minimal, confidence-building summary numbers (must reconcile):
	const payoutBuilderPaysIncGst = gstBreakdown.incGst;
	const payoutFeeIncGst = commissionCalc.commissionIncGst;
	const payoutYouGetPaidNet =
		Math.round((payoutBuilderPaysIncGst - payoutFeeIncGst) * 100) / 100;

	const payoutBreakdownItems: PayoutSummaryBreakdownItem[] = useMemo(() => {
		const items: PayoutSummaryBreakdownItem[] = [];

		items.push({
			label: "BuildMatch fee rate",
			value: `${Math.round(commissionRate * 100)}%`,
			hint:
				commissionRule.reason === "large_job"
					? "Reduced rate for high-value jobs"
					: commissionRule.reason === "repeat_3_plus"
						? "Reduced rate for repeat builders"
						: "Standard rate",
		});

		if (isGstRegistered) {
			items.push({
				label: "Your quote (before GST)",
				value: gstBreakdown.exGst,
			});
			items.push({ label: "GST (10%)", value: gstBreakdown.gstAmount });
		}

		items.push({
			label: "Builder pays (incl GST)",
			value: payoutBuilderPaysIncGst,
		});
		items.push({ label: "BuildMatch fee (incl GST)", value: payoutFeeIncGst });
		items.push({ label: "You get paid (net)", value: payoutYouGetPaidNet });

		return items;
	}, [
		commissionRate,
		commissionRule.reason,
		gstBreakdown.exGst,
		gstBreakdown.gstAmount,
		isGstRegistered,
		payoutBuilderPaysIncGst,
		payoutFeeIncGst,
		payoutYouGetPaidNet,
	]);

	const uploadSwmsFile = async (): Promise<string | null> => {
		if (!swmsFile || !profile) return swmsUrl;

		setUploadingSwms(true);
		try {
			const fileExt = swmsFile.name.split(".").pop();
			const fileName = `${profile.user_id}/${Date.now()}-swms.${fileExt}`;

			const { error: uploadError } = await supabase.storage
				.from("swms-documents")
				.upload(fileName, swmsFile);

			if (uploadError) throw uploadError;

			// Return the file path for storage - signed URLs will be generated when viewing
			// Format: bucket_base_url/swms-documents/user_id/filename
			const { data: urlData } = supabase.storage
				.from("swms-documents")
				.getPublicUrl(fileName);

			// Store the path rather than public URL (bucket is private, needs signed URL to view)
			return urlData.publicUrl;
		} catch (error: any) {
			toast({
				title: "Error",
				description: "Failed to upload SWMS document",
				variant: "destructive",
			});
			return null;
		} finally {
			setUploadingSwms(false);
		}
	};

	const handleBidFormSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (profile) {
			const canReceivePayments = await canSubcontractorReceivePayments(
				supabase,
				profile.id,
			);
			if (!canReceivePayments) {
				sonnerToast.error("Stripe Account Required", {
					description:
						"Please complete your Stripe account setup in your profile settings before submitting bids. You need this to receive payments.",
					duration: 5000,
				});
				setTimeout(() => router.push("/subcontractor/profile"), 400);
				return;
			}
		}
		const hasScope = inclusions.trim() || exclusions.trim();
		if (!hasScope) {
			setShowScopeSkipDialog(true);
		} else {
			setShowBidConfirmDialog(true);
		}
	};

	const handleSubmitBid = async () => {
		if (profile) {
			const canReceivePayments = await canSubcontractorReceivePayments(
				supabase,
				profile.id,
			);
			if (!canReceivePayments) {
				sonnerToast.error("Stripe Account Required", {
					description:
						"Please complete your Stripe account setup in your profile settings before submitting bids. You need this to receive payments.",
					duration: 5000,
				});
				setTimeout(() => router.push("/subcontractor/profile"), 400);
				return;
			}
		}
		if (!profile || !id) return;

		// Validate milestones for fixed price bids
		if (pricingType === "fixed") {
			const milestoneTotal = proposedMilestones.reduce(
				(sum, m) => sum + (m.amount || 0),
				0,
			);
			const bidTotal = Number.parseFloat(bidAmount) || 0;
			if (Math.abs(milestoneTotal - bidTotal) >= 0.01) {
				toast({
					title: "Invalid Milestones",
					description: "Milestone amounts must equal your bid total.",
					variant: "destructive",
				});
				return;
			}
			const emptyTitles = proposedMilestones.some((m) => !m.title.trim());
			if (emptyTitles) {
				toast({
					title: "Missing Milestone Titles",
					description: "All milestones must have a title.",
					variant: "destructive",
				});
				return;
			}
		}

		setSubmitting(true);
		try {
			// Upload SWMS if a new file was selected
			let finalSwmsUrl = swmsUrl;
			if (swmsFile) {
				finalSwmsUrl = await uploadSwmsFile();
			}

			const bidData = {
				job_id: id,
				subcontractor_id: profile.id,
				amount:
					pricingType === "hourly"
						? totalEstimatedAmount
						: Number.parseFloat(bidAmount),
				message: bidMessage || null,
				inclusions: inclusions.trim() || null,
				exclusions: exclusions.trim() || null,
				estimated_days: estimatedDays ? Number.parseInt(estimatedDays) : null,
				swms_url: finalSwmsUrl,
				pricing_type: pricingType,
				hourly_rate: pricingType === "hourly" ? hourlyRateNum : null,
				estimated_hours: pricingType === "hourly" ? totalEstimatedHours : null,
				estimated_workers:
					pricingType === "hourly" ? estimatedWorkersNum : null,
				duration_type: pricingType === "hourly" ? durationType : null,
				is_gst_inclusive: isGstInclusive,
			};

			let bidId = existingBid?.id;

			if (existingBid) {
				const { error } = await supabase
					.from("bids")
					.update(bidData)
					.eq("id", existingBid.id);
				if (error) throw error;
			} else {
				// Check for a withdrawn bid to reactivate instead of creating new
				const { data: withdrawnBid } = await supabase
					.from("bids")
					.select("id")
					.eq("job_id", id)
					.eq("subcontractor_id", profile.id)
					.eq("status", "withdrawn")
					.maybeSingle();

				if (withdrawnBid) {
					// Reactivate the withdrawn bid with new data
					const { error } = await supabase
						.from("bids")
						.update({ ...bidData, status: "pending" })
						.eq("id", withdrawnBid.id);
					if (error) throw error;
					bidId = withdrawnBid.id;
				} else {
					// Create new bid
					const { data: newBid, error } = await supabase
						.from("bids")
						.insert(bidData)
						.select("id")
						.single();
					if (error) throw error;
					bidId = newBid.id;
				}

				// Notify builder about new bid
				if (job?.builder_id) {
					const builderUserId = await getUserIdFromProfileId(job.builder_id);
					if (builderUserId) {
						await createNotification({
							userId: builderUserId,
							type: "bid_received",
							title: "New Bid Received! 💰",
							message: `You received a new bid of $${bidData.amount.toLocaleString()} for "${job.title}"`,
							link: `/builder/jobs/${id}`,
							jobId: id,
							callerProfileId: profile.id,
						});
					}
				}
			}

			// Save proposed milestones for fixed price bids
			if (pricingType === "fixed" && bidId && proposedMilestones.length > 0) {
				// Delete existing milestones first
				await supabase.from("bid_milestones").delete().eq("bid_id", bidId);

				// Insert new milestones
				const milestonesToInsert = proposedMilestones.map((m, index) => ({
					bid_id: bidId,
					title: m.title,
					description: m.description || null,
					amount: m.amount,
					order_index: index,
				}));

				const { error: milestoneError } = await supabase
					.from("bid_milestones")
					.insert(milestonesToInsert);

				if (milestoneError) throw milestoneError;
			}

			toast({
				title: "Success",
				description: existingBid
					? "Your bid has been updated"
					: "Your bid has been submitted",
			});

			setSwmsFile(null);
			fetchJobDetails();
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message || "Failed to submit bid",
				variant: "destructive",
			});
		} finally {
			setSubmitting(false);
		}
	};

	const handleWithdrawBid = async () => {
		if (!existingBid) return;

		try {
			const { error } = await supabase
				.from("bids")
				.update({ status: "withdrawn" })
				.eq("id", existingBid.id);
			if (error) throw error;
			toast({
				title: "Bid Withdrawn",
				description:
					"Your bid has been withdrawn. You can submit a new bid if you wish.",
			});
			// Reset bid form state for re-bidding
			setExistingBid(null);
			setBidAmount("");
			setBidMessage("");
			setInclusions("");
			setExclusions("");
			setEstimatedDays("");
			setSwmsUrl(null);
			setSwmsFile(null);
			setPricingType("fixed");
			setHourlyRate("");
			setEstimatedHours("");
			setEstimatedWorkers("1");
			setDurationType("hours");
			setIsGstInclusive(true);
			setProposedMilestones([]);
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		}
	};

	// Opens the milestone complete dialog
	const handleOpenMilestoneComplete = (milestone: JobMilestone) => {
		setMilestoneToComplete(milestone);
		setShowMilestoneCompleteDialog(true);
	};

	// Handles the actual milestone completion with photos
	const handleMarkMilestoneComplete = async (
		milestone: JobMilestone,
		photoUrls: string[],
	) => {
		if (!profile) return;
		setProcessingMilestone(true);
		try {
			const { error } = await supabase
				.from("job_milestones")
				.update({
					status: "work_complete",
					requested_at: new Date().toISOString(),
					progress_photos: photoUrls.length > 0 ? photoUrls : null,
				})
				.eq("id", milestone.id);

			if (error) throw error;

			// Notify builder about milestone completion
			if (job?.builder_id && profile) {
				const builderUserId = await getUserIdFromProfileId(job.builder_id);
				if (builderUserId) {
					await createNotification({
						userId: builderUserId,
						type: "milestone_complete",
						title: "Milestone Work Completed 🔨",
						message: `Work on "${milestone.title}" for "${job.title}" is complete and ready for review`,
						link: `/builder/jobs/${id}`,
						jobId: id,
						callerProfileId: profile.id,
					});
				}
			}

			toast({
				title: "Milestone Marked Complete",
				description: `"${milestone.title}" sent to builder for review. They have 72 hours to approve or dispute.`,
			});

			fetchJobDetails();
		} catch (error: any) {
			logger.error("Error marking milestone complete:", error);
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
			throw error; // Re-throw so dialog can handle it
		} finally {
			setProcessingMilestone(false);
		}
	};

	// Site visit request handlers
	const handleSubmitSiteVisit = async (
		dates: Date[],
		notes: string,
		timeSlots?: Record<string, string>,
	) => {
		if (!profile || !id) return;

		setSubmittingSiteVisit(true);
		try {
			const dateStrings = dates.map((d) => format(d, "yyyy-MM-dd"));

			if (siteVisitRequest) {
				// Update existing request
				const { error } = await supabase
					.from("site_visit_requests")
					.update({
						proposed_dates: dateStrings,
						subcontractor_notes: notes || null,
						time_slots: timeSlots || {},
						status: "pending",
					})
					.eq("id", siteVisitRequest.id);
				if (error) throw error;
				toast({ title: "Updated", description: "Site visit request updated" });
			} else {
				// Create new request
				const { error } = await supabase.from("site_visit_requests").insert({
					job_id: id,
					subcontractor_id: profile.id,
					proposed_dates: dateStrings,
					subcontractor_notes: notes || null,
					time_slots: timeSlots || {},
				});
				if (error) throw error;

				// Notify builder about site visit request
				if (job?.builder_id) {
					const builderUserId = await getUserIdFromProfileId(job.builder_id);
					if (builderUserId) {
						await createNotification({
							userId: builderUserId,
							type: "site_visit_requested",
							title: "Site Visit Requested 📅",
							message: `A subcontractor wants to visit the site for "${job.title}"`,
							link: `/builder/jobs/${id}`,
							jobId: id,
							callerProfileId: profile.id,
						});
					}
				}
				toast({
					title: "Submitted",
					description: "Site visit request sent to builder",
				});
			}

			setSiteVisitDialogOpen(false);
			fetchJobDetails();
		} catch (error: any) {
			logger.error("Error submitting site visit:", error);
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setSubmittingSiteVisit(false);
		}
	};

	const handleCancelSiteVisit = async () => {
		if (!siteVisitRequest) return;

		try {
			const { error } = await supabase
				.from("site_visit_requests")
				.delete()
				.eq("id", siteVisitRequest.id);
			if (error) throw error;
			toast({
				title: "Cancelled",
				description: "Site visit request cancelled",
			});
			setSiteVisitRequest(null);
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		}
	};

	// Time log handlers
	const handleSubmitTimeLog = async (data: {
		hours_worked: number;
		workers_count: number;
		work_date: Date;
		description: string;
		timesheet_file?: File;
		total_amount?: number;
		worker_details?: { id: string; rate: string; hours: string }[];
	}) => {
		if (!profile || !id || !existingBid) return;

		if (submittingTimeLog) return;
		setSubmittingTimeLog(true);

		try {
			let timesheetUrl = null;
			const workDateStr = format(data.work_date, "yyyy-MM-dd");

			// Upload timesheet if provided
			if (data.timesheet_file) {
				const fileExt = data.timesheet_file.name.split(".").pop();
				const fileName = `${profile.user_id}/${Date.now()}-timesheet.${fileExt}`;

				const { error: uploadError } = await supabase.storage
					.from("swms-documents")
					.upload(fileName, data.timesheet_file);

				if (!uploadError) {
					const { data: urlData } = supabase.storage
						.from("swms-documents")
						.getPublicUrl(fileName);
					timesheetUrl = urlData.publicUrl;
				}
			}

			// Calculate actual totals from worker details if provided
			let totalHours = data.hours_worked;
			let totalAmount = data.total_amount || 0;
			let workerDetailsJson = null;
			let workersCount = data.workers_count;

			if (data.worker_details && data.worker_details.length > 0) {
				// Calculate total hours from all workers
				totalHours = data.worker_details.reduce(
					(sum, w) => sum + (Number.parseFloat(w.hours) || 0),
					0,
				);
				// Calculate total amount from all workers (rate x hours)
				totalAmount = data.worker_details.reduce((sum, w) => {
					const rate = Number.parseFloat(w.rate) || 0;
					const hours = Number.parseFloat(w.hours) || 0;
					return sum + rate * hours;
				}, 0);
				// Store worker details as JSON with proper numeric types
				workerDetailsJson = data.worker_details.map((w) => ({
					id: w.id,
					rate: Number.parseFloat(w.rate) || 0,
					hours: Number.parseFloat(w.hours) || 0,
				}));

				workersCount = workerDetailsJson.length;
			}

			// Ensure there is only ONE pending submission for this bid + date.
			// (Prevents accidental double-click / duplicate inserts.)
			const { data: pendingSameDay, error: pendingFetchError } = await supabase
				.from("time_logs")
				.select("id, created_at")
				.eq("bid_id", existingBid.id)
				.eq("subcontractor_id", profile.id)
				.eq("work_date", workDateStr)
				.eq("status", "pending")
				.order("created_at", { ascending: false });

			if (pendingFetchError) throw pendingFetchError;

			let didInsert = false;
			const payload = {
				hours_worked: totalHours,
				workers_count: workersCount,
				work_date: workDateStr,
				description: data.description || null,
				timesheet_url: timesheetUrl,
				total_amount: totalAmount,
				worker_details: workerDetailsJson,
				updated_at: new Date().toISOString(),
			} as any;

			if (pendingSameDay && pendingSameDay.length > 0) {
				const keepId = pendingSameDay[0].id;

				// Clean up any older duplicates (if they exist)
				const duplicateIds = pendingSameDay.slice(1).map((x: any) => x.id);
				if (duplicateIds.length > 0) {
					const { error: deleteDupError } = await supabase
						.from("time_logs")
						.delete()
						.in("id", duplicateIds);
					if (deleteDupError) throw deleteDupError;
				}

				const { error: updateError } = await supabase
					.from("time_logs")
					.update(payload)
					.eq("id", keepId);
				if (updateError) throw updateError;
			} else {
				const { error: insertError } = await supabase.from("time_logs").insert({
					bid_id: existingBid.id,
					job_id: id,
					subcontractor_id: profile.id,
					...payload,
				});
				if (insertError) throw insertError;
				didInsert = true;
			}

			// Notify builder about new time log
			if (didInsert && job?.builder_id) {
				const builderUserId = await getUserIdFromProfileId(job.builder_id);
				if (builderUserId) {
					const logMessage =
						workersCount > 1
							? `${workersCount} workers, ${totalHours} total hours ($${totalAmount.toLocaleString()})`
							: `${totalHours} hours ($${totalAmount.toLocaleString()})`;
					await createNotification({
						userId: builderUserId,
						type: "time_log_submitted",
						title: "Timesheet Submitted ⏱️",
						message: `${profile.full_name} logged ${logMessage} for "${job.title}" - requires your approval`,
						link: `/builder/jobs/${id}`,
						jobId: id,
						callerProfileId: profile.id,
					});
				}
			}

			const logMessage =
				workersCount > 1
					? `${workersCount} workers, ${totalHours} total hours ($${totalAmount.toLocaleString()}) ${didInsert ? "submitted" : "updated"}`
					: `${totalHours} hours ($${totalAmount.toLocaleString()}) ${didInsert ? "submitted" : "updated"}`;
			toast({ title: "Time Logged", description: logMessage });
			fetchJobDetails();
		} catch (error: any) {
			logger.error("Error logging time:", error);
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setSubmittingTimeLog(false);
		}
	};

	if (loading) {
		return (
			<PortalLayout type="subcontractor">
				<div className="space-y-6">
					<div className="h-8 w-48 animate-pulse rounded bg-muted" />
					<Card>
						<CardContent className="pt-6">
							<div className="h-64 animate-pulse rounded-lg bg-muted" />
						</CardContent>
					</Card>
				</div>
			</PortalLayout>
		);
	}

	if (!job) {
		return (
			<PortalLayout type="subcontractor">
				<div className="py-12 text-center">
					<p className="text-muted-foreground">Job not found</p>
					<Button asChild className="mt-4">
						<Link href="/subcontractor/jobs">Back to Jobs</Link>
					</Button>
				</div>
			</PortalLayout>
		);
	}

	const bidAccepted = existingBid?.status === "accepted";

	return (
		<PortalLayout type="subcontractor">
			<div className="space-y-6">
				<div className="flex items-center justify-between">
					<Button
						variant="ghost"
						onClick={() => router.push("/subcontractor/jobs")}
						className="gap-2"
					>
						<ArrowLeft className="h-4 w-4" /> Back to Jobs
					</Button>
					{profile &&
						bidAccepted &&
						(job.status === "open" || job.status === "in_progress") && (
							<TrustSafetyActions
								jobId={job.id}
								jobTitle={job.title}
								jobStatus={job.status}
								currentUserProfileId={profile.id}
								currentUserRole="subcontractor"
								otherPartyProfileId={job.builder_id}
								otherPartyName={
									(job as any).builder?.full_name ||
									(job as any).builder?.company_name
								}
								hasPaidMilestones={milestones.some((m) => m.status === "paid")}
								onJobCancelled={() => router.push("/subcontractor/jobs")}
								onIssueReported={fetchJobDetails}
							/>
						)}
				</div>

				<Tabs defaultValue="overview" className="space-y-4">
					<TabsList>
						<TabsTrigger value="overview">Overview</TabsTrigger>
						<TabsTrigger value="payment-history">Payment history</TabsTrigger>
					</TabsList>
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
													job.status === "open" ? "default" : "secondary"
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

								{job.site_access_details && (
									<div>
										<h3 className="mb-2 font-semibold">Site Access Details</h3>
										<p className="text-muted-foreground">
											{job.site_access_details}
										</p>
									</div>
								)}

								{signedImageUrls.length > 0 && (
									<div>
										<h3 className="mb-2 flex items-center gap-2 font-semibold">
											<ImageIcon className="h-4 w-4" />
											Job Photos & Documents
										</h3>
										<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
											{signedImageUrls.map((url, index) => (
												<a
													key={index}
													href={url}
													target="_blank"
													rel="noopener noreferrer"
													className="relative aspect-square overflow-hidden rounded-lg border transition-colors hover:border-primary"
												>
													{url.match(/\.(jpg|jpeg|png|gif|webp)/i) ||
													url.includes("image") ? (
														<img
															src={url}
															alt={`Job attachment ${index + 1}`}
															className="h-full w-full object-cover"
														/>
													) : (
														<div className="flex h-full w-full flex-col items-center justify-center bg-secondary/50">
															<FileText className="mb-1 h-8 w-8 text-muted-foreground" />
															<span className="text-muted-foreground text-xs">
																Document
															</span>
														</div>
													)}
												</a>
											))}
										</div>
									</div>
								)}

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

									{job.end_date && (
										<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
											<Clock className="h-5 w-5 text-primary" />
											<div>
												<p className="text-muted-foreground text-sm">
													End Date
												</p>
												<p className="font-medium">
													{format(new Date(job.end_date), "dd MMM yyyy")}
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

						{/* Milestones Section - Show when bid is accepted */}
						{bidAccepted && milestones.length > 0 && (
							<Card>
								<CardHeader>
									<CardTitle className="text-lg">Payment Milestones</CardTitle>
									<CardDescription>
										Mark milestones complete as you finish the work. Builder has
										48 hours to approve.
									</CardDescription>
								</CardHeader>
								<CardContent>
									<MilestoneList
										milestones={milestones}
										userType="subcontractor"
										onMarkComplete={handleOpenMilestoneComplete}
										loading={processingMilestone}
									/>
								</CardContent>
							</Card>
						)}

						{/* Variations Section - Show for in-progress jobs */}
						{job.status === "in_progress" && bidAccepted && existingBid && (
							<Card>
								<CardHeader>
									<div className="flex items-center justify-between">
										<div>
											<CardTitle className="flex items-center gap-2 text-lg">
												<FileEdit className="h-5 w-5" />
												Variations & Change Orders
											</CardTitle>
											<CardDescription>
												Request scope changes or review variation requests from
												the builder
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
											originalTotal={existingBid.amount}
											currentTotal={
												existingBid.amount + (job.variation_total || 0)
											}
										/>
									)}
									<VariationList
										variations={variations}
										currentUserId={profile!.id}
										jobTitle={job.title}
										isBuilder={false}
										onRefresh={fetchJobDetails}
									/>
								</CardContent>
							</Card>
						)}

						{/* Escalation Banner - Show for in-progress jobs */}
						{job.status === "in_progress" && bidAccepted && (
							<EscalationBanner issueType="dispute" />
						)}

						<StripeDisputesCard jobId={id} role="subcontractor" />

						{/* Time Logs Section - Show for accepted hourly jobs */}
						{bidAccepted &&
							existingBid?.pricing_type === "hourly" &&
							existingBid.hourly_rate && (
								<>
									{job.status === "in_progress" && (
										<Card>
											<CardHeader>
												<CardTitle className="text-lg">
													Finish the job
												</CardTitle>
												<CardDescription>
													When the work is finished, mark the job complete so
													the builder can approve any final timesheets and close
													it out.
												</CardDescription>
											</CardHeader>
											<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
												<div className="text-muted-foreground text-sm">
													{completionRequest?.status === "approved"
														? "Approved by builder."
														: completionRequest?.status === "requested"
															? "Waiting for builder approval."
															: "Not marked complete yet."}
												</div>
												<Button
													onClick={handleRequestHourlyJobCompletion}
													disabled={
														requestingCompletion ||
														completionRequest?.status === "requested" ||
														completionRequest?.status === "approved"
													}
												>
													{completionRequest?.status === "requested"
														? "Sent"
														: requestingCompletion
															? "Sending…"
															: "Mark job complete"}
												</Button>
											</CardContent>
										</Card>
									)}

									<TimeLogList
										logs={timeLogs}
										hourlyRate={existingBid.hourly_rate}
										userType="subcontractor"
									/>
									<TimeLogForm
										hourlyRate={existingBid.hourly_rate}
										onSubmit={handleSubmitTimeLog}
										loading={submittingTimeLog}
									/>
								</>
							)}

						{/* Site Visit */}
						{siteVisitRequest ? (
							<SiteVisitStatus
								request={siteVisitRequest}
								onEdit={() => setSiteVisitDialogOpen(true)}
								onCancel={handleCancelSiteVisit}
							/>
						) : job.status === "open" ? (
							<Card>
								<CardHeader>
									<CardTitle className="flex items-center gap-2 text-lg">
										<Calendar className="h-5 w-5" />
										Site Visit
									</CardTitle>
									<CardDescription>
										Request a site inspection before submitting your bid.
									</CardDescription>
								</CardHeader>
								<CardContent>
									<Button
										variant="outline"
										className="w-full"
										onClick={() => setSiteVisitDialogOpen(true)}
									>
										<Calendar className="mr-2 h-4 w-4" />
										Request Site Visit
									</Button>
								</CardContent>
							</Card>
						) : null}

						{/* Review Prompt - Show when job is completed */}
						{job.status === "completed" && bidAccepted && job.builder && (
							<ReviewPromptCard
								jobId={job.id}
								jobTitle={job.title}
								otherPartyName={
									job.builder.company_name || job.builder.full_name
								}
								userType="subcontractor"
								hasSubmittedReview={!!myReview}
								isReviewVisible={myReview?.is_visible ?? false}
								otherPartySubmitted={!!otherReview}
							/>
						)}

						{job.builder && (
							<Card>
								<CardHeader>
									<CardTitle className="text-lg">Posted By</CardTitle>
								</CardHeader>
								<CardContent>
									<div className="flex items-center gap-4">
										<div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
											<Building className="h-6 w-6 text-primary" />
										</div>
										<div className="flex-1">
											<div className="flex flex-wrap items-center gap-2">
												<BuilderProfileDialog
													builderProfileId={job.builder_id}
													trigger={
														<div className="inline-flex cursor-pointer items-center gap-2">
															<p className="font-medium hover:underline">
																{job.builder.company_name ||
																	job.builder.full_name}
															</p>
															<ProfileRatingBadge
																avgRating={builderRating.avgRating}
																totalReviews={builderRating.totalReviews}
																size="sm"
																profileId={job.builder_id}
																profileName={
																	job.builder.company_name ||
																	job.builder.full_name
																}
															/>
														</div>
													}
												/>
											</div>
											<p className="text-muted-foreground text-sm">
												{job.builder.full_name}
											</p>
										</div>
									</div>
									<Button
										variant="outline"
										className="mt-4 w-full"
										onClick={async () => {
											if (job.builder) {
												const conversationId = await startConversation(
													job.builder.id,
													id,
												);
												if (conversationId) {
													router.push(
														`/subcontractor/messages?conversation=${conversationId}`,
													);
												}
											}
										}}
									>
										<MessageSquare className="mr-2 h-4 w-4" />
										Message Builder
									</Button>
								</CardContent>
							</Card>
						)}
					</div>
					<div className="space-y-6">
						<Card>
							<CardHeader>
								<CardTitle className="text-lg">
									{existingBid ? "Your Bid" : "Submit a Bid"}
								</CardTitle>
								{existingBid && (
									<Badge
										variant={
											existingBid.status === "pending"
												? "secondary"
												: existingBid.status === "accepted"
													? "default"
													: "destructive"
										}
									>
										{existingBid.status.charAt(0).toUpperCase() +
											existingBid.status.slice(1)}
									</Badge>
								)}
							</CardHeader>
							<CardContent>
								{job.status !== "open" && !bidAccepted ? (
									<p className="py-4 text-center text-muted-foreground">
										This job is no longer accepting bids
									</p>
								) : bidAccepted ? (
									<div className="space-y-3 py-4 text-center">
										<p className="font-medium text-primary">
											🎉 Congratulations! Your bid was accepted.
										</p>
										<p className="font-bold text-2xl">
											${existingBid?.amount.toLocaleString()}
										</p>
										<p className="text-muted-foreground text-sm">
											{milestones.length > 0
												? `${milestones.filter((m) => m.status === "paid").length} of ${milestones.length} milestones paid`
												: "Waiting for builder to set up payment milestones"}
										</p>
									</div>
								) : existingBid?.status === "withdrawn" ? (
									<p className="py-4 text-center text-muted-foreground">
										You have withdrawn your bid for this job
									</p>
								) : (
									<form onSubmit={handleBidFormSubmit} className="space-y-4">
										{/* Pricing Type Toggle */}
										<div className="space-y-2">
											<Label>Pricing Type</Label>
											<RadioGroup
												value={pricingType}
												onValueChange={(v) =>
													setPricingType(v as "fixed" | "hourly")
												}
												className="flex gap-4"
											>
												<div className="flex items-center space-x-2">
													<RadioGroupItem value="fixed" id="fixed" />
													<Label htmlFor="fixed" className="cursor-pointer">
														Fixed Price
													</Label>
												</div>
												<div className="flex items-center space-x-2">
													<RadioGroupItem value="hourly" id="hourly" />
													<Label htmlFor="hourly" className="cursor-pointer">
														Hourly Rate
													</Label>
												</div>
											</RadioGroup>
										</div>

										{pricingType === "fixed" ? (
											<div className="space-y-2">
												<Label htmlFor="amount">Your Bid Amount ($)</Label>
												<Input
													id="amount"
													type="number"
													placeholder="Enter your bid amount"
													value={bidAmount}
													onChange={(e) => setBidAmount(e.target.value)}
													required
													min="1"
												/>
											</div>
										) : (
											<div className="space-y-4">
												{/* Hourly Rate */}
												<div className="space-y-2">
													<Label htmlFor="hourlyRate">
														Hourly Rate ($ per worker)
													</Label>
													<Input
														id="hourlyRate"
														type="number"
														placeholder="e.g. 75"
														value={hourlyRate}
														onChange={(e) => setHourlyRate(e.target.value)}
														required
														min="1"
													/>
												</div>

												{/* Workers */}
												<div className="space-y-2">
													<Label htmlFor="workers">Number of Workers</Label>
													<Input
														id="workers"
														type="number"
														placeholder="e.g. 3"
														value={estimatedWorkers}
														onChange={(e) =>
															setEstimatedWorkers(e.target.value)
														}
														required
														min="1"
													/>
												</div>

												{/* Duration */}
												<div className="grid grid-cols-2 gap-3">
													<div className="space-y-2">
														<Label htmlFor="estDuration">
															Estimated Duration
														</Label>
														<Input
															id="estDuration"
															type="number"
															placeholder="e.g. 40"
															value={estimatedHours}
															onChange={(e) =>
																setEstimatedHours(e.target.value)
															}
															required
															min="1"
														/>
													</div>
													<div className="space-y-2">
														<Label>Unit</Label>
														<Select
															value={durationType}
															onValueChange={(v) =>
																setDurationType(v as "hours" | "days" | "weeks")
															}
														>
															<SelectTrigger>
																<SelectValue />
															</SelectTrigger>
															<SelectContent>
																<SelectItem value="hours">Hours</SelectItem>
																<SelectItem value="days">
																	Days (8hrs)
																</SelectItem>
																<SelectItem value="weeks">
																	Weeks (40hrs)
																</SelectItem>
															</SelectContent>
														</Select>
													</div>
												</div>

												{/* Estimate Breakdown */}
												{hourlyRateNum > 0 && estimatedHoursNum > 0 && (
													<div className="rounded-lg border border-primary/20 bg-primary/10 p-3">
														<p className="mb-2 font-medium text-sm">
															Estimate $
														</p>
														<div className="space-y-1 text-muted-foreground text-xs">
															<div className="flex justify-between">
																<span>
																	${hourlyRateNum}/hr × {estimatedWorkersNum}{" "}
																	worker{estimatedWorkersNum > 1 ? "s" : ""}
																</span>
																<span>
																	$
																	{(
																		hourlyRateNum * estimatedWorkersNum
																	).toLocaleString()}
																	/hr
																</span>
															</div>
															<div className="flex justify-between">
																<span>
																	× {estimatedHoursNum} {durationType} (
																	{totalEstimatedHours} total hours)
																</span>
															</div>
															<div className="mt-1 flex justify-between border-t pt-1 font-medium text-foreground text-sm">
																<span>Total Estimate</span>
																<span>
																	${totalEstimatedAmount.toLocaleString()}
																</span>
															</div>
														</div>
													</div>
												)}
											</div>
										)}

										{bidAmountNum > 0 && (
											<div className="space-y-4">
												{/* GST Toggle for GST Registered businesses */}
												{isGstRegistered && (
													<div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/10 p-3">
														<div className="space-y-1">
															<Label
																htmlFor="gst-inclusive"
																className="font-medium text-sm"
															>
																Amount includes GST
															</Label>
															<p className="text-muted-foreground text-xs">
																{isGstInclusive
																	? "Your quote includes 10% GST"
																	: "GST will be added to your quote"}
															</p>
														</div>
														<Switch
															id="gst-inclusive"
															checked={isGstInclusive}
															onCheckedChange={setIsGstInclusive}
														/>
													</div>
												)}

												{/* Pricing summary (default view) + expandable breakdown */}
												<PayoutSummary
													builderPaysIncGst={payoutBuilderPaysIncGst}
													buildMatchFeeIncGst={payoutFeeIncGst}
													youGetPaidNet={payoutYouGetPaidNet}
													breakdownItems={payoutBreakdownItems}
												/>

												{!isGstRegistered && (
													<div className="flex items-center gap-2 rounded-lg bg-secondary/30 p-3">
														<GSTRegistrationBadge isRegistered={false} />
														<span className="text-muted-foreground text-xs">
															No GST applies to your quotes
														</span>
													</div>
												)}

												{/* (Commission/GST details are shown inside “View breakdown”) */}

												{commissionRule.discountApplied && (
													<p className="text-muted-foreground text-xs">
														Referral reward applied:{" "}
														{Math.round(
															(1 -
																commissionRule.finalRate /
																	commissionRule.baseRate) *
																100,
														)}
														% off your commission rate on this job.
													</p>
												)}

												{commissionRule.reason !== "repeat_3_plus" &&
													commissionRule.reason !== "large_job" && (
														<p className="text-muted-foreground text-xs">
															Complete{" "}
															{Math.max(0, 3 - completedJobsWithBuilder)} more
															job
															{Math.max(0, 3 - completedJobsWithBuilder) === 1
																? ""
																: "s"}{" "}
															with this builder to unlock the 7.5% repeat rate
															(jobs $75k+ are 5%).
														</p>
													)}

												{/* Proposed Milestones - Only for fixed price */}
												{pricingType === "fixed" && (
													<div className="border-t pt-2">
														<ProposedMilestonesForm
															totalAmount={Number.parseFloat(bidAmount) || 0}
															milestones={proposedMilestones}
															onChange={setProposedMilestones}
														/>
													</div>
												)}
											</div>
										)}
										{pricingType === "fixed" && (
											<div className="space-y-2">
												<Label htmlFor="days">Estimated Days to Complete</Label>
												<Input
													id="days"
													type="number"
													placeholder="e.g. 5"
													value={estimatedDays}
													onChange={(e) => setEstimatedDays(e.target.value)}
													min="1"
												/>
											</div>
										)}
										<div className="space-y-2">
											<Label htmlFor="inclusions">
												What&apos;s included in your quote (optional)
											</Label>
											<Textarea
												id="inclusions"
												placeholder="e.g. labour, materials, permits covered by this price"
												value={inclusions}
												onChange={(e) => setInclusions(e.target.value)}
												rows={3}
											/>
											<p className="text-muted-foreground text-xs">
												Builders use this to compare bids. Listing inclusions helps your bid stand out.
											</p>
										</div>
										<div className="space-y-2">
											<Label htmlFor="exclusions">
												What&apos;s excluded (optional)
											</Label>
											<Textarea
												id="exclusions"
												placeholder="e.g. materials supplied by builder, council permits"
												value={exclusions}
												onChange={(e) => setExclusions(e.target.value)}
												rows={3}
											/>
											<p className="text-muted-foreground text-xs">
												Items not covered by your quote. Helps avoid scope creep.
											</p>
										</div>
										<div className="space-y-2">
											<Label htmlFor="message">
												Message to Builder (optional)
											</Label>
											<Textarea
												id="message"
												placeholder="Describe your experience, approach, or any questions..."
												value={bidMessage}
												onChange={(e) => setBidMessage(e.target.value)}
												rows={4}
											/>
										</div>

										<div className="space-y-2">
											<Label>
												Additional Documents (SWMS / Insurance etc.)
											</Label>
											<p className="text-muted-foreground text-xs">
												Attach relevant documents for this job (optional)
											</p>

											{(swmsUrl || swmsFile) && (
												<div className="flex items-center gap-2 rounded-lg bg-secondary/50 p-3">
													<FileText className="h-5 w-5 text-primary" />
													<span className="flex-1 truncate text-sm">
														{swmsFile ? swmsFile.name : "Document attached"}
													</span>
													<Button
														type="button"
														variant="ghost"
														size="sm"
														onClick={() => {
															setSwmsFile(null);
															setSwmsUrl(null);
														}}
													>
														<X className="h-4 w-4" />
													</Button>
												</div>
											)}

											{!swmsUrl && !swmsFile && (
												<div className="rounded-lg border-2 border-dashed p-4 text-center">
													<input
														type="file"
														id="swms-upload"
														accept=".pdf,.doc,.docx"
														className="hidden"
														onChange={(e) => {
															const file = e.target.files?.[0];
															if (file) setSwmsFile(file);
														}}
													/>
													<label
														htmlFor="swms-upload"
														className="cursor-pointer"
													>
														<Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
														<p className="text-muted-foreground text-sm">
															Click to upload document
														</p>
														<p className="mt-1 text-muted-foreground text-xs">
															PDF, Word, or image files
														</p>
													</label>
												</div>
											)}
										</div>
										<Button
											type="submit"
											className="w-full"
											disabled={submitting}
										>
											{submitting
												? "Submitting..."
												: existingBid
													? "Update Bid"
													: "Submit Bid"}
										</Button>
										{existingBid && existingBid.status === "pending" && (
											<Button
												type="button"
												variant="outline"
												className="w-full"
												onClick={handleWithdrawBid}
											>
												Withdraw Bid
											</Button>
										)}
									</form>
								)}

								{/* Scope skip confirmation: both inclusions and exclusions empty */}
								<AlertDialog
									open={showScopeSkipDialog}
									onOpenChange={setShowScopeSkipDialog}
								>
									<AlertDialogContent>
										<AlertDialogHeader>
											<AlertDialogTitle>No scope specified</AlertDialogTitle>
											<AlertDialogDescription>
												You haven&apos;t specified inclusions or exclusions. Builders use these to compare bids fairly. Submit anyway?
											</AlertDialogDescription>
										</AlertDialogHeader>
										<AlertDialogFooter>
											<AlertDialogCancel>Go back</AlertDialogCancel>
											<AlertDialogAction
												onClick={() => {
													setShowScopeSkipDialog(false);
													setShowBidConfirmDialog(true);
												}}
											>
												Submit anyway
											</AlertDialogAction>
										</AlertDialogFooter>
									</AlertDialogContent>
								</AlertDialog>

								{/* Bid Confirmation Dialog */}
								<AlertDialog
									open={showBidConfirmDialog}
									onOpenChange={setShowBidConfirmDialog}
								>
									<AlertDialogContent>
										<AlertDialogHeader>
											<AlertDialogTitle>
												{existingBid ? "Update Bid?" : "Submit Bid?"}
											</AlertDialogTitle>
											<AlertDialogDescription>
												{existingBid
													? "Are you sure you want to update your bid? The builder will be notified of the changes."
													: "Are you sure you want to submit this bid? Once submitted, you can update it until the builder makes a decision."}
												<span className="mt-2 block font-medium text-foreground">
													Amount:{" "}
													{formatCurrency(
														pricingType === "hourly"
															? totalEstimatedAmount
															: Number.parseFloat(bidAmount) || 0,
													)}
													{pricingType === "hourly" && " (estimated)"}
												</span>
											</AlertDialogDescription>
										</AlertDialogHeader>
										<AlertDialogFooter>
											<AlertDialogCancel>Cancel</AlertDialogCancel>
											<AlertDialogAction
												onClick={() => {
													setShowBidConfirmDialog(false);
													handleSubmitBid();
												}}
											>
												{existingBid ? "Confirm Update" : "Confirm Submission"}
											</AlertDialogAction>
										</AlertDialogFooter>
									</AlertDialogContent>
								</AlertDialog>
							</CardContent>
						</Card>
					</div>
				</div>
					</TabsContent>
					<TabsContent value="payment-history" className="mt-4">
						{job && (
							<RefundRequestsSection
								jobId={job.id}
								onSuccess={fetchJobDetails}
							/>
						)}
						<Card>
							<CardHeader className="flex flex-row items-start justify-between gap-4">
								<div>
									<CardTitle>Payment history</CardTitle>
									<CardDescription>
										Milestone payments, timesheet payments, and refunds for this job.
									</CardDescription>
								</div>
								<Button
									variant="outline"
									size="sm"
									onClick={() => setRefundRequestDialogOpen(true)}
								>
									Request refund
								</Button>
							</CardHeader>
							<CardContent>
								<PaymentHistoryTable
									entries={paymentHistoryEntries}
									loading={paymentHistoryLoading}
								/>
							</CardContent>
						</Card>
					</TabsContent>
				</Tabs>
			</div>
			{/* Site Visit Request Dialog */}
			{job && (
				<SiteVisitRequestDialog
					open={siteVisitDialogOpen}
					onOpenChange={setSiteVisitDialogOpen}
					onSubmit={handleSubmitSiteVisit}
					jobTitle={job.title}
					jobLocation={`${job.suburb ? job.suburb + ", " : ""}${job.state || job.location}`}
					existingDates={siteVisitRequest?.proposed_dates.map(
						(d) => new Date(d),
					)}
					loading={submittingSiteVisit}
				/>
			)}

			{/* Milestone Complete Dialog */}
			<MilestoneCompleteDialog
				milestone={milestoneToComplete}
				open={showMilestoneCompleteDialog}
				onOpenChange={setShowMilestoneCompleteDialog}
				onComplete={handleMarkMilestoneComplete}
			/>

			{/* Refund Request Dialog */}
			{job && (
				<RefundRequestDialog
					jobId={job.id}
					open={refundRequestDialogOpen}
					onOpenChange={setRefundRequestDialogOpen}
					onSuccess={fetchJobDetails}
				/>
			)}

			{/* Variation Request Dialog */}
			{job && profile && existingBid && (
				<VariationRequestDialog
					open={variationDialogOpen}
					onOpenChange={setVariationDialogOpen}
					jobId={job.id}
					jobTitle={job.title}
					requesterId={profile.id}
					otherPartyId={job.builder_id}
					currentTotal={existingBid.amount + (job.variation_total || 0)}
					milestones={milestones.map((m) => ({
						id: m.id,
						title: m.title,
						amount: m.amount,
						order_index: m.order_index,
					}))}
					onSuccess={fetchJobDetails}
				/>
			)}
		</PortalLayout>
	);
}

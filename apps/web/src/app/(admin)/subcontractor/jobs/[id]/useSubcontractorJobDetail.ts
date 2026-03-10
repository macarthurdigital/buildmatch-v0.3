"use client";

import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useJobDisputes } from "@/hooks/useJobDisputes";
import { useJobRealtimeUpdates } from "@/hooks/useJobRealtimeUpdates";
import { toast as sonnerToast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { subcontractorKeys } from "@/lib/query-keys";
import { getCommissionRate } from "@/lib/commission";
import {
	calculateCommissionWithGST,
	calculateGST,
} from "@/lib/gst";
import { logger } from "@/lib/logger";
import { calculateTimeLogTotal } from "@/lib/time-log-types";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import { canSubcontractorReceivePayments } from "@/lib/stripe-account";
import type { Bid, Job, Review } from "@/lib/types";
import type { PricingType } from "@/lib/types";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { ProposedMilestone } from "@/components/milestones/ProposedMilestonesForm";
import type { SiteVisitRequest } from "@/components/site-visits/SiteVisitStatus";
import type { TimeLog } from "@/components/time-tracking/TimeLogList";
import type { JobVariation } from "@/components/variations/VariationList";
import type { PayoutSummaryBreakdownItem } from "@/components/ui/payout-summary";
import type { DisputeDetails } from "@/components/disputes/DisputeStatusCard";
import type { Database } from "@/integrations/supabase/types";
import type { RateProgressLog, RateItemInfo } from "@/components/rate-progress/RateProgressList";
import type { RateItemOption } from "@/components/rate-progress/RateProgressForm";
import { toDateKey } from "@/components/site-visits/utils";

type JobCompletionRequestRow =
	Database["public"]["Tables"]["job_completion_requests"]["Row"];

export type ExistingBid = Bid & {
	pricing_type?: string;
	hourly_rate?: number;
	estimated_hours?: number;
	margin_percent?: number | null;
};

export function useSubcontractorJobDetail(id: string | undefined) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { profile } = useAuth();
	const { disputes, refetch: refetchDisputes } = useJobDisputes(id);

	const invalidateJobsList = useCallback(() => {
		if (profile?.id) {
			queryClient.invalidateQueries({
				queryKey: subcontractorKeys.jobs(profile.id),
			});
		}
	}, [queryClient, profile?.id]);

	const [job, setJob] = useState<Job | null>(null);
	const [existingBid, setExistingBid] = useState<ExistingBid | null>(null);
	const [milestones, setMilestones] = useState<JobMilestone[]>([]);
	const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
	const [siteVisitRequest, setSiteVisitRequest] =
		useState<SiteVisitRequest | null>(null);
	const [completionRequest, setCompletionRequest] =
		useState<JobCompletionRequestRow | null>(null);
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

	const [pricingType, setPricingType] = useState<PricingType>("fixed");
	const [hourlyRate, setHourlyRate] = useState("");
	const [estimatedHours, setEstimatedHours] = useState("");
	const [estimatedWorkers, setEstimatedWorkers] = useState("1");
	const [durationType, setDurationType] = useState<"hours" | "days" | "weeks">("hours");
	const [marginPercent, setMarginPercent] = useState("");
	const [rateItems, setRateItems] = useState<Array<{ id?: string; description: string; unit: string; unit_rate: number; estimated_quantity: number }>>([]);
	const [rateProgressLogs, setRateProgressLogs] = useState<RateProgressLog[]>([]);
	const [bidRateItemsForProgress, setBidRateItemsForProgress] = useState<RateItemInfo[]>([]);
	const [submittingRateProgress, setSubmittingRateProgress] = useState(false);
	const [isGstInclusive, setIsGstInclusive] = useState(true);
	const [quoteValidityDays, setQuoteValidityDays] = useState("30");
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [completedJobsWithBuilder, setCompletedJobsWithBuilder] = useState(0);
	const [bidInsurancePL, setBidInsurancePL] = useState(false);
	const [bidInsuranceWC, setBidInsuranceWC] = useState(false);
	const [insuranceWarrantyAccepted, setInsuranceWarrantyAccepted] = useState(false);
	const [insuranceDetails, setInsuranceDetails] = useState<{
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
	}>({
		plPolicyNumber: null,
		plExpiry: null,
		plUrl: null,
		wcPolicyNumber: null,
		wcExpiry: null,
		wcUrl: null,
		piHeld: false,
		piPolicyNumber: null,
		piExpiry: null,
		piUrl: null,
	});

	const [proposedMilestones, setProposedMilestones] = useState<ProposedMilestone[]>([]);
	const [siteVisitDialogOpen, setSiteVisitDialogOpen] = useState(false);
	const [submittingSiteVisit, setSubmittingSiteVisit] = useState(false);
	const [myReview, setMyReview] = useState<Review | null>(null);
	const [otherReview, setOtherReview] = useState<Review | null>(null);
	const [showBidConfirmDialog, setShowBidConfirmDialog] = useState(false);
	const [showScopeSkipDialog, setShowScopeSkipDialog] = useState(false);
	const [milestoneToComplete, setMilestoneToComplete] = useState<JobMilestone | null>(null);
	const [showMilestoneCompleteDialog, setShowMilestoneCompleteDialog] = useState(false);
	const [showCompletionConfirm, setShowCompletionConfirm] = useState(false);
	const [variations, setVariations] = useState<JobVariation[]>([]);
	const [variationDialogOpen, setVariationDialogOpen] = useState(false);
	const [refundRequestDialogOpen, setRefundRequestDialogOpen] = useState(false);
	const [disputeResponseDialogOpen, setDisputeResponseDialogOpen] = useState(false);
	const [selectedDispute, setSelectedDispute] = useState<DisputeDetails | null>(null);
	const [previewingContract, setPreviewingContract] = useState(false);
	const [hasPreviewedContract, setHasPreviewedContract] = useState(false);
	const [termsAccepted, setTermsAccepted] = useState(false);
	const [contractPreviewPdfUrl, setContractPreviewPdfUrl] = useState<string | null>(null);
	const [contractPreviewOpen, setContractPreviewOpen] = useState(false);

	/** Once initial load has applied server data to insurance toggles, don't overwrite on refetch (e.g. when closing contract preview). */
	const hasInitializedInsuranceFromServer = useRef(false);

	/** Keep profile in a ref so fetchJobDetails can be stable (deps [id] only). Avoids effect re-running when profile reference changes and prevents "Maximum update depth" when toggling bid form switches. */
	const profileRef = useRef(profile);
	profileRef.current = profile;

	const fetchJobDetails = useCallback(async () => {
		if (!id) return;
		const profileForFetch = profileRef.current;
		try {
			const { data: jobData } = await supabase
				.from("jobs")
				.select(
					"*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name, role)",
				)
				.eq("id", id)
				.maybeSingle();

			if (jobData) {
				setJob(jobData as unknown as Job);
				if (jobData.images && jobData.images.length > 0) {
					setSignedImageUrls(jobData.images);
				}
			}

			if (profileForFetch && jobData) {
				const { data: subProfile } = await supabase
					.from("subcontractor_profiles")
					.select(
						"is_gst_registered, insurance_public_liability, insurance_workers_comp, insurance_policy_number, insurance_expiry, insurance_public_liability_url, insurance_workers_comp_url, insurance_workers_comp_expiry, insurance_workers_comp_policy_number, pi_insurance_held, pi_insurance_policy_number, pi_insurance_expiry, pi_insurance_url",
					)
					.eq("profile_id", profileForFetch.id)
					.maybeSingle();
				if (subProfile) {
					const sp = subProfile as unknown as Record<string, unknown>;
					setIsGstRegistered((sp.is_gst_registered as boolean) ?? false);
					if (!hasInitializedInsuranceFromServer.current) {
						setBidInsurancePL((sp.insurance_public_liability as boolean) ?? false);
						setBidInsuranceWC((sp.insurance_workers_comp as boolean) ?? false);
					}
					setInsuranceDetails({
						plPolicyNumber: (sp.insurance_policy_number as string) ?? null,
						plExpiry: sp.insurance_expiry != null ? String(sp.insurance_expiry).slice(0, 10) : null,
						plUrl: (sp.insurance_public_liability_url as string) ?? null,
						wcPolicyNumber: (sp.insurance_workers_comp_policy_number as string) ?? null,
						wcExpiry: sp.insurance_workers_comp_expiry != null ? String(sp.insurance_workers_comp_expiry).slice(0, 10) : null,
						wcUrl: (sp.insurance_workers_comp_url as string) ?? null,
						piHeld: (sp.pi_insurance_held as boolean) ?? false,
						piPolicyNumber: (sp.pi_insurance_policy_number as string) ?? null,
						piExpiry: (sp.pi_insurance_expiry as string) ?? null,
						piUrl: (sp.pi_insurance_url as string) ?? null,
					});
				}

				const { data: previousJobs } = await supabase
					.from("bids")
					.select("id, job:jobs!inner(builder_id, status)")
					.eq("subcontractor_id", profileForFetch.id)
					.eq("status", "accepted");
				if (previousJobs) {
					const completedCount = (previousJobs as { job?: { builder_id?: string; status?: string } }[]).filter(
						(bid: { job?: { builder_id?: string; status?: string } }) =>
							bid.job?.builder_id === jobData.builder_id && bid.job?.status === "completed",
					).length;
					setCompletedJobsWithBuilder(completedCount);
					setHasWorkedWithBuilder(completedCount > 0);
				}

				const { data: visitData } = await supabase
					.from("site_visit_requests")
					.select("*")
					.eq("job_id", id)
					.eq("subcontractor_id", profileForFetch.id)
					.maybeSingle();
				if (visitData) setSiteVisitRequest(visitData as SiteVisitRequest);

				const { data: bidData } = await supabase
					.from("bids")
					.select("*")
					.eq("job_id", id)
					.eq("subcontractor_id", profileForFetch.id)
					.maybeSingle();

				if (bidData && bidData.status !== "withdrawn") {
					const bid = bidData as Record<string, unknown>;
					setExistingBid(bid as unknown as ExistingBid);
					setBidAmount(String(bid.amount));
					setBidMessage((bid.message as string) || "");
					setInclusions((bid.inclusions as string) ?? "");
					setExclusions((bid.exclusions as string) ?? "");
					setEstimatedDays(bid.estimated_days != null ? String(bid.estimated_days) : "");
					setSwmsUrl((bid.swms_url as string) || null);
					setPricingType((bid.pricing_type as PricingType) || "fixed");
					setHourlyRate(bid.hourly_rate != null ? String(bid.hourly_rate) : "");
					setEstimatedHours(bid.estimated_hours != null ? String(bid.estimated_hours) : "");
					setMarginPercent(bid.margin_percent != null ? String(bid.margin_percent) : "");
					setIsGstInclusive((bid.is_gst_inclusive as boolean) ?? true);
					setQuoteValidityDays(
						bid.quote_validity_days != null
							? String(bid.quote_validity_days)
							: "30",
					);
					if (!hasInitializedInsuranceFromServer.current) {
						setBidInsurancePL((bid.bid_insurance_public_liability as boolean) ?? false);
						setBidInsuranceWC((bid.bid_insurance_workers_comp as boolean) ?? false);
					}
					setHasPreviewedContract(true);

					const { data: bidMilestonesData } = await supabase
						.from("bid_milestones")
						.select("*")
						.eq("bid_id", bid.id as string)
						.order("order_index", { ascending: true });
					if (bidMilestonesData && bidMilestonesData.length > 0) {
						setProposedMilestones(
							bidMilestonesData.map((m: Record<string, unknown>) => ({
								id: m.id as string,
								title: (m.title as string) || "",
								description: (m.description as string) || "",
								amount: m.amount as number,
								order_index: m.order_index as number,
							})),
						);
					}

					if ((bid.pricing_type as string) === "schedule_of_rates") {
						const { data: rateItemsData } = await supabase
							.from("bid_rate_items")
							.select("id, description, unit, unit_rate, estimated_quantity")
							.eq("bid_id", bid.id as string)
							.order("order_index", { ascending: true });
						if (rateItemsData && rateItemsData.length > 0) {
							setBidRateItemsForProgress(
								rateItemsData.map((r: Record<string, unknown>) => ({
									id: String(r.id),
									description: (r.description as string) || "",
									unit: (r.unit as string) || "each",
									unit_rate: Number(r.unit_rate) || 0,
									estimated_quantity: Number(r.estimated_quantity) || 0,
								})),
							);
							setRateItems(
								rateItemsData.map((r: Record<string, unknown>) => ({
									id: r.id != null ? String(r.id) : undefined,
									description: (r.description as string) || "",
									unit: (r.unit as string) || "each",
									unit_rate: Number(r.unit_rate) || 0,
									estimated_quantity: Number(r.estimated_quantity) || 0,
								})),
							);
						}
					}

					if (bidData.status === "accepted") {
						const { data: milestonesData } = await supabase
							.from("job_milestones")
							.select("*")
							.eq("job_id", id)
							.order("order_index", { ascending: true });
						if (milestonesData) setMilestones(milestonesData as JobMilestone[]);

						if (bid.pricing_type === "hourly" || bid.pricing_type === "cost_plus") {
							const { data: timeLogsData } = await supabase
								.from("time_logs")
								.select("*")
								.eq("bid_id", bid.id as string)
								.order("work_date", { ascending: false })
								.limit(2000);
							if (timeLogsData) setTimeLogs(timeLogsData as TimeLog[]);

							const { data: completionData } = await supabase
								.from("job_completion_requests")
								.select("*")
								.eq("job_id", id)
								.maybeSingle();
							setCompletionRequest(completionData || null);
						}

						if (bid.pricing_type === "schedule_of_rates") {
							const { data: completionData } = await supabase
								.from("job_completion_requests")
								.select("*")
								.eq("job_id", id)
								.maybeSingle();
							setCompletionRequest(completionData || null);

							const { data: progressData } = await supabase
								.from("rate_progress_logs")
								.select("*")
								.eq("job_id", id)
								.order("created_at", { ascending: false });
							setRateProgressLogs((progressData as RateProgressLog[]) || []);
						}
					}
				}
			}

			if (profileForFetch) {
				const { data: reviewsData } = await supabase
					.from("reviews")
					.select("*")
					.eq("job_id", id);
				if (reviewsData) {
					const mine = reviewsData.find((r: { reviewer_id: string }) => r.reviewer_id === profileForFetch.id);
					const other = reviewsData.find((r: { reviewee_id: string }) => r.reviewee_id === profileForFetch.id);
					setMyReview((mine as Review) || null);
					setOtherReview((other as Review) || null);
				}

				const { data: variationsData } = await supabase
					.from("job_variations")
					.select(
						"*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)",
					)
					.eq("job_id", id)
					.order("created_at", { ascending: false });
				if (variationsData) setVariations(variationsData as JobVariation[]);
			}
			hasInitializedInsuranceFromServer.current = true;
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
	}, [id]);

	useEffect(() => {
		if (id) fetchJobDetails();
	}, [id, profile?.id, fetchJobDetails]);

	useJobRealtimeUpdates(
		id,
		() => {
			fetchJobDetails();
			refetchDisputes();
		},
		!loading && !!job,
	);

	const handleRequestHourlyJobCompletion = useCallback(async () => {
		if (!profile || !id || !job) return;
		const allowed =
			existingBid?.status === "accepted" &&
			(existingBid.pricing_type === "hourly" ||
				existingBid.pricing_type === "cost_plus" ||
				existingBid.pricing_type === "schedule_of_rates");
		if (!existingBid || !allowed) return;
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
					},
					{ onConflict: "job_id" },
				)
				.select("*")
				.maybeSingle();
			if (error) throw error;
			setCompletionRequest(data || null);
			const builderUserId = await getUserIdFromProfileId(job.builder_id);
			const isScheduleOfRates = existingBid.pricing_type === "schedule_of_rates";
			if (builderUserId) {
				await createNotification({
					userId: builderUserId,
					type: "job_completion_requested",
					title: "Job marked complete",
					message: isScheduleOfRates
						? `The subcontractor marked "${job.title}" as complete. Please approve any final progress logs and close out the job.`
						: `The subcontractor marked "${job.title}" as complete. Please approve the final timesheets and close out the job.`,
					link: `/builder/jobs/${id}`,
					jobId: id,
				});
			}
			toast({
				title: "Sent to builder",
				description: "The builder has been notified to approve and close out the job.",
			});
			await fetchJobDetails();
		} catch (e: unknown) {
			logger.error("Failed to request job completion", e);
			toast({
				title: "Error",
				description: (e as Error).message || "Could not send completion request",
				variant: "destructive",
			});
		} finally {
			setRequestingCompletion(false);
		}
	}, [profile, id, job, existingBid, fetchJobDetails]);

	const hourlyRateNum = Number.parseFloat(hourlyRate) || 0;
	const estimatedHoursNum = Number.parseFloat(estimatedHours) || 0;
	const estimatedWorkersNum = Number.parseInt(estimatedWorkers) || 1;
	const durationMultiplier =
		durationType === "weeks" ? 40 : durationType === "days" ? 8 : 1;
	const totalEstimatedHours = estimatedHoursNum * durationMultiplier;
	const totalEstimatedAmount =
		hourlyRateNum * totalEstimatedHours * estimatedWorkersNum;
	const scheduleOfRatesTotal = rateItems.reduce(
		(sum, item) => sum + item.unit_rate * item.estimated_quantity,
		0,
	);
	const bidAmountNum =
		pricingType === "hourly"
			? totalEstimatedAmount
			: pricingType === "schedule_of_rates"
				? scheduleOfRatesTotal
				: pricingType === "cost_plus"
					? (Number.parseFloat(bidAmount) || 0) *
						(1 + (Number.parseFloat(marginPercent) || 0) / 100)
					: Number.parseFloat(bidAmount) || 0;

	const gstBreakdown = useMemo(
		() => calculateGST(bidAmountNum, isGstInclusive, isGstRegistered),
		[bidAmountNum, isGstInclusive, isGstRegistered],
	);
	const commissionRule = useMemo(
		() =>
			getCommissionRate({
				amountExGst: gstBreakdown.exGst,
				completedJobsWithBuilder,
				discountMultiplier: profile?.next_commission_discount_multiplier ?? null,
			}),
		[gstBreakdown.exGst, completedJobsWithBuilder, profile?.next_commission_discount_multiplier],
	);
	const commissionRate = commissionRule.finalRate;
	const commissionCalc = useMemo(
		() => calculateCommissionWithGST(gstBreakdown.exGst, commissionRate),
		[gstBreakdown.exGst, commissionRate],
	);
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
			items.push({ label: "Your quote (before GST)", value: gstBreakdown.exGst });
			items.push({ label: "GST (10%)", value: gstBreakdown.gstAmount });
		}
		items.push({ label: "Builder pays (incl GST)", value: payoutBuilderPaysIncGst });
		items.push({ label: "BuildMatch fee (incl GST)", value: payoutFeeIncGst });
		items.push({ label: "You get paid (net)", value: payoutYouGetPaidNet });
		return items;
	}, [
		commissionRate,
		commissionRule.reason,
		gstBreakdown.exGst,
		gstBreakdown.gstAmount,
		gstBreakdown.incGst,
		isGstRegistered,
		payoutBuilderPaysIncGst,
		payoutFeeIncGst,
		payoutYouGetPaidNet,
	]);

	const uploadSwmsFile = useCallback(async (): Promise<string | null> => {
		if (!swmsFile || !profile) return swmsUrl;
		setUploadingSwms(true);
		try {
			const fileExt = swmsFile.name.split(".").pop();
			const fileName = `${profile.user_id}/${Date.now()}-swms.${fileExt}`;
			const { error: uploadError } = await supabase.storage
				.from("swms-documents")
				.upload(fileName, swmsFile);
			if (uploadError) throw uploadError;
			const { data: urlData } = supabase.storage
				.from("swms-documents")
				.getPublicUrl(fileName);
			return urlData.publicUrl;
		} catch {
			toast({
				title: "Error",
				description: "Failed to upload SWMS document",
				variant: "destructive",
			});
			return null;
		} finally {
			setUploadingSwms(false);
		}
	}, [swmsFile, profile, swmsUrl]);

	const handlePreviewContract = useCallback(async () => {
		if (!profile || !id) return;
		setPreviewingContract(true);
		try {
			const { data: { session } } = await supabase.auth.getSession();
			if (!session?.access_token) {
				toast({
					title: "Sign in required",
					description: "Please sign in to preview the contract.",
					variant: "destructive",
				});
				setPreviewingContract(false);
				return;
			}
			let body: { bid_id?: string; draft: boolean; preview_data?: Record<string, unknown> };
			if (existingBid) {
				body = { bid_id: existingBid.id, draft: true };
			} else {
			const costBase = Number.parseFloat(bidAmount) || 0;
			const amount =
					pricingType === "hourly"
						? totalEstimatedAmount
						: pricingType === "schedule_of_rates"
							? scheduleOfRatesTotal
							: pricingType === "cost_plus"
								? costBase * (1 + (Number.parseFloat(marginPercent) || 0) / 100)
								: costBase;
				if (amount <= 0) {
					toast({
						title: "Enter a price",
						description:
							"Please enter your bid amount before previewing the contract.",
						variant: "destructive",
					});
					setPreviewingContract(false);
					return;
				}
				body = {
					draft: true,
					preview_data: {
						subcontractor_id: profile.id,
						amount,
						pricing_type: pricingType,
						hourly_rate: pricingType === "hourly" ? hourlyRateNum : null,
						estimated_hours: pricingType === "hourly" ? totalEstimatedHours : null,
						estimated_workers: pricingType === "hourly" ? estimatedWorkersNum : null,
						duration_type: pricingType === "hourly" ? durationType : null,
						margin_percent:
							pricingType === "cost_plus" && marginPercent.trim()
								? Number.parseFloat(marginPercent)
								: null,
						is_gst_inclusive: isGstInclusive,
						quote_validity_days: Number.parseInt(quoteValidityDays, 10) || 30,
						inclusions: inclusions.trim() || null,
						exclusions: exclusions.trim() || null,
						message: bidMessage.trim() || null,
						bid_insurance_public_liability: bidInsurancePL,
						bid_insurance_workers_comp: bidInsuranceWC,
						milestones:
							pricingType === "fixed"
								? proposedMilestones.map((m) => ({
										title: m.title,
										description: m.description,
										amount: m.amount,
									}))
								: [],
						rate_items:
							pricingType === "schedule_of_rates"
								? rateItems.map((r) => ({
										description: r.description,
										unit: r.unit,
										unit_rate: r.unit_rate,
										estimated_quantity: r.estimated_quantity,
									}))
								: [],
					},
				};
			}
			const res = await fetch(`/api/jobs/${id}/contract`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify(body),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				throw new Error((data as { error?: string }).error || res.statusText || "Failed to preview contract");
			}
			let pdfUrl: string;
			if (data?.document_url) {
				pdfUrl = data.document_url;
			} else if (data?.pdf_base64) {
				const byteChars = atob(data.pdf_base64);
				const byteArray = new Uint8Array(byteChars.length);
				for (let i = 0; i < byteChars.length; i++)
					byteArray[i] = byteChars.charCodeAt(i);
				const blob = new Blob([byteArray], { type: "application/pdf" });
				pdfUrl = URL.createObjectURL(blob);
			} else {
				throw new Error("No document returned");
			}
			setContractPreviewPdfUrl(pdfUrl);
			setContractPreviewOpen(true);
			setHasPreviewedContract(true);
		} catch (err: unknown) {
			toast({
				title: "Error",
				description: (err as Error).message || "Failed to preview contract",
				variant: "destructive",
			});
		} finally {
			setPreviewingContract(false);
		}
	}, [
		profile,
		id,
		existingBid,
		pricingType,
		bidAmount,
		totalEstimatedAmount,
		scheduleOfRatesTotal,
		hourlyRateNum,
		totalEstimatedHours,
		estimatedWorkersNum,
		durationType,
		marginPercent,
		rateItems,
		isGstInclusive,
		quoteValidityDays,
		inclusions,
		exclusions,
		bidMessage,
		bidInsurancePL,
		bidInsuranceWC,
		proposedMilestones,
	]);

	const handleBidFormSubmit = useCallback(
		async (e: React.FormEvent) => {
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
			if (!hasScope) setShowScopeSkipDialog(true);
			else setShowBidConfirmDialog(true);
		},
		[profile, inclusions, exclusions, router],
	);

	const handleSubmitBid = useCallback(async () => {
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
		if (pricingType === "fixed") {
			const milestoneTotal = proposedMilestones.reduce(
				(sum, m) => sum + (m.amount || 0),
				0,
			);
			const bidTotal = Number.parseFloat(bidAmount) || 0;
			if (Math.abs(milestoneTotal - bidTotal) >= 0.01) {
				sonnerToast.error("Invalid Milestones", {
					description: "Milestone amounts must equal your bid total.",
				});
				return;
			}
			const emptyTitles = proposedMilestones.some((m) => !m.title.trim());
			if (emptyTitles) {
				sonnerToast.error("Missing Milestone Titles", {
					description: "All milestones must have a title.",
				});
				return;
			}
		}
		if (pricingType === "cost_plus") {
			const amount = Number.parseFloat(bidAmount) || 0;
			const margin = Number.parseFloat(marginPercent) || 0;
			if (amount <= 0) {
				sonnerToast.error("Invalid amount", {
					description: "Enter an estimated cost amount for cost plus.",
				});
				return;
			}
			if (margin < 0 || margin > 100) {
				sonnerToast.error("Invalid margin", {
					description: "Margin must be between 0 and 100%.",
				});
				return;
			}
		}
		if (pricingType === "schedule_of_rates") {
			const validItems = rateItems.filter(
				(item) =>
					item.description.trim() &&
					item.unit_rate > 0 &&
					item.estimated_quantity > 0,
			);
			if (validItems.length === 0) {
				sonnerToast.error("Invalid rate schedule", {
					description: "Add at least one rate item with description, rate and quantity.",
				});
				return;
			}
			if (proposedMilestones.length > 0) {
				const milestoneTotal = proposedMilestones.reduce(
					(sum, m) => sum + (m.amount || 0),
					0,
				);
				if (Math.abs(milestoneTotal - scheduleOfRatesTotal) >= 0.01) {
					sonnerToast.error("Invalid Milestones", {
						description: "Milestone amounts must equal your rate schedule total.",
					});
					return;
				}
				const emptyTitles = proposedMilestones.some((m) => !m.title.trim());
				if (emptyTitles) {
					sonnerToast.error("Missing Milestone Titles", {
						description: "All milestones must have a title.",
					});
					return;
				}
			}
		}
		setSubmitting(true);
		try {
			let finalSwmsUrl = swmsUrl;
			if (swmsFile) finalSwmsUrl = await uploadSwmsFile();

			const bidData = {
				job_id: id,
				subcontractor_id: profile.id,
				amount:
					pricingType === "hourly"
						? totalEstimatedAmount
						: pricingType === "schedule_of_rates"
							? scheduleOfRatesTotal
							: Number.parseFloat(bidAmount),
				message: bidMessage || null,
				inclusions: inclusions.trim() || null,
				exclusions: exclusions.trim() || null,
				estimated_days: estimatedDays ? Number.parseInt(estimatedDays) : null,
				swms_url: finalSwmsUrl,
				pricing_type: pricingType,
				hourly_rate: pricingType === "hourly" ? hourlyRateNum : null,
				estimated_hours: pricingType === "hourly" ? totalEstimatedHours : null,
				estimated_workers: pricingType === "hourly" ? estimatedWorkersNum : null,
				duration_type: pricingType === "hourly" ? durationType : null,
				margin_percent:
					pricingType === "cost_plus" && marginPercent.trim()
						? Number.parseFloat(marginPercent)
						: null,
				is_gst_inclusive: isGstInclusive,
				quote_validity_days: Number.parseInt(quoteValidityDays, 10) || 30,
				bid_insurance_public_liability: bidInsurancePL,
				bid_insurance_workers_comp: bidInsuranceWC,
			};

			let bidId = existingBid?.id;
			if (existingBid) {
				const { error } = await supabase
					.from("bids")
					.update(bidData)
					.eq("id", existingBid.id);
				if (error) throw error;
			} else {
				const { data: withdrawnBid } = await supabase
					.from("bids")
					.select("id")
					.eq("job_id", id)
					.eq("subcontractor_id", profile.id)
					.eq("status", "withdrawn")
					.maybeSingle();
				if (withdrawnBid) {
					const { error } = await supabase
						.from("bids")
						.update({ ...bidData, status: "pending" })
						.eq("id", withdrawnBid.id);
					if (error) throw error;
					bidId = withdrawnBid.id;
				} else {
					const { data: newBid, error } = await supabase
						.from("bids")
						.insert(bidData)
						.select("id")
						.single();
					if (error) throw error;
					bidId = newBid.id;
				}
				if (job?.builder_id) {
					const builderUserId = await getUserIdFromProfileId(job.builder_id);
					if (builderUserId) {
						const storedAmount = (bidData as { amount: number }).amount;
						const displayAmount =
							pricingType === "cost_plus" && marginPercent.trim()
								? storedAmount *
									(1 + (Number.parseFloat(marginPercent) || 0) / 100)
								: storedAmount;
						await createNotification({
							userId: builderUserId,
							type: "bid_received",
							title: "New Bid Received! 💰",
							message: `You received a new bid of $${displayAmount.toLocaleString()} for "${job.title}"`,
							link: `/builder/jobs/${id}`,
							jobId: id,
						});
					}
				}
			}
			if (pricingType === "fixed" && bidId && proposedMilestones.length > 0) {
				await supabase.from("bid_milestones").delete().eq("bid_id", bidId);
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
			if (pricingType === "schedule_of_rates" && bidId) {
				await supabase.from("bid_rate_items").delete().eq("bid_id", bidId);
				const validItems = rateItems.filter(
					(item) =>
						item.description.trim() &&
						(item.unit_rate > 0 || item.estimated_quantity > 0),
				);
				if (validItems.length > 0) {
					const itemsToInsert = validItems.map((item, index) => ({
						bid_id: bidId,
						description: item.description.trim(),
						unit: item.unit || "each",
						unit_rate: item.unit_rate,
						estimated_quantity: item.estimated_quantity,
						order_index: index,
					}));
					const { error: rateError } = await supabase
						.from("bid_rate_items")
						.insert(itemsToInsert);
					if (rateError) throw rateError;
				}
				await supabase.from("bid_milestones").delete().eq("bid_id", bidId);
				if (proposedMilestones.length > 0) {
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
			}
			sonnerToast.success(existingBid ? "Bid updated" : "Bid submitted", {
				description: existingBid
					? "Your bid has been updated."
					: "Your bid has been submitted. The builder will be notified.",
			});
			setSwmsFile(null);
			invalidateJobsList();
			fetchJobDetails();
		} catch (error: unknown) {
			sonnerToast.error("Failed to submit bid", {
				description: (error as Error)?.message || "Something went wrong. Please try again.",
			});
		} finally {
			setSubmitting(false);
		}
	}, [
		profile,
		id,
		job,
		existingBid,
		pricingType,
		bidAmount,
		bidMessage,
		inclusions,
		exclusions,
		estimatedDays,
		swmsUrl,
		swmsFile,
		proposedMilestones,
		hourlyRateNum,
		totalEstimatedHours,
		totalEstimatedAmount,
		estimatedWorkersNum,
		durationType,
		isGstInclusive,
		quoteValidityDays,
		bidInsurancePL,
		bidInsuranceWC,
		uploadSwmsFile,
		fetchJobDetails,
		invalidateJobsList,
	]);

	const handleWithdrawBid = useCallback(async () => {
		if (!existingBid) return;
		try {
			const { error } = await supabase
				.from("bids")
				.update({ status: "withdrawn" })
				.eq("id", existingBid.id);
			if (error) throw error;
			toast({
				title: "Bid Withdrawn",
				description: "Your bid has been withdrawn. You can submit a new bid if you wish.",
			});
			invalidateJobsList();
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
		} catch (error: unknown) {
			toast({
				title: "Error",
				description: (error as Error).message,
				variant: "destructive",
			});
		}
	}, [existingBid, invalidateJobsList]);

	const handleOpenMilestoneComplete = useCallback((milestone: JobMilestone) => {
		setMilestoneToComplete(milestone);
		setShowMilestoneCompleteDialog(true);
	}, []);

	const handleMarkMilestoneComplete = useCallback(
		async (milestone: JobMilestone, photoUrls: string[]) => {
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
						});
					}
				}
				toast({
					title: "Milestone Marked Complete",
					description: `"${milestone.title}" sent to builder for review. They have 7 days to approve or dispute.`,
				});
				invalidateJobsList();
				fetchJobDetails();
			} catch (error: unknown) {
				logger.error("Error marking milestone complete:", error);
				toast({
					title: "Error",
					description: (error as Error).message,
					variant: "destructive",
				});
				throw error;
			} finally {
				setProcessingMilestone(false);
			}
		},
		[profile, job, id, fetchJobDetails, invalidateJobsList],
	);

	const handleSubmitSiteVisit = useCallback(
		async (
			dates: Date[],
			notes: string,
			timeSlots?: Record<string, string>,
		) => {
			if (!profile || !id) return;
			setSubmittingSiteVisit(true);
			try {
				const dateStrings = dates.map((d) => format(d, "yyyy-MM-dd"));
				if (siteVisitRequest) {
					const isCounterProposal =
						siteVisitRequest.response_required_from === "subcontractor";
					const { error } = await supabase
						.from("site_visit_requests")
						.update({
							proposed_dates: dateStrings,
							subcontractor_notes: notes || null,
							time_slots: timeSlots || {},
							accepted_date: null,
							status: "pending",
							last_proposed_by: "subcontractor",
							response_required_from: "builder",
						})
						.eq("id", siteVisitRequest.id);
					if (error) throw error;
					if (job?.builder_id) {
						const builderUserId = await getUserIdFromProfileId(job.builder_id);
						if (builderUserId) {
							await createNotification({
								userId: builderUserId,
								type: isCounterProposal
									? "site_visit_counter_proposed"
									: "site_visit_requested",
								title: isCounterProposal
									? "Site Visit Counter-Proposal"
									: "Site Visit Requested 📅",
								message: isCounterProposal
									? `A subcontractor proposed new site visit dates for "${job.title}".`
									: `A subcontractor updated their site visit request for "${job.title}".`,
								link: `/builder/jobs/${id}`,
								jobId: id,
							});
						}
					}
					toast({
						title: isCounterProposal ? "Counter-Proposal Sent" : "Updated",
						description: isCounterProposal
							? "The builder can now review your proposed dates."
							: "Site visit request updated",
					});
				} else {
					const { error } = await supabase.from("site_visit_requests").insert({
						job_id: id,
						subcontractor_id: profile.id,
						proposed_dates: dateStrings,
						subcontractor_notes: notes || null,
						time_slots: timeSlots || {},
						last_proposed_by: "subcontractor",
						response_required_from: "builder",
					});
					if (error) throw error;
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
							});
						}
					}
					toast({
						title: "Submitted",
						description: "Site visit request sent to builder",
					});
				}
				setSiteVisitDialogOpen(false);
				invalidateJobsList();
				fetchJobDetails();
			} catch (error: unknown) {
				logger.error("Error submitting site visit:", error);
				toast({
					title: "Error",
					description: (error as Error).message,
					variant: "destructive",
				});
			} finally {
				setSubmittingSiteVisit(false);
			}
		},
		[profile, id, job, siteVisitRequest, fetchJobDetails, invalidateJobsList],
	);

	const handleAcceptSiteVisit = useCallback(
		async (acceptedDate: string) => {
			if (!siteVisitRequest || !id) return;
			setSubmittingSiteVisit(true);
			try {
				const acceptedDateKey = toDateKey(acceptedDate);
				const timeSlots = {
					...(siteVisitRequest.time_slots ?? {}),
					[acceptedDateKey]:
						siteVisitRequest.time_slots?.[acceptedDateKey] ?? "09:00-17:00",
				};
				const { error } = await supabase
					.from("site_visit_requests")
					.update({
						status: "accepted",
						accepted_date: acceptedDate,
						time_slots: timeSlots,
						response_required_from: null,
						last_proposed_by:
							siteVisitRequest.last_proposed_by ?? "builder",
					})
					.eq("id", siteVisitRequest.id);

				if (error) throw error;

				if (job?.builder_id) {
					const builderUserId = await getUserIdFromProfileId(job.builder_id);
					if (builderUserId) {
						await createNotification({
							userId: builderUserId,
							type: "site_visit_accepted",
							title: "Site Visit Confirmed! 📅",
							message: `The subcontractor confirmed the site visit for "${job.title}" on ${format(new Date(acceptedDate), "MMMM d, yyyy")}.`,
							link: `/builder/jobs/${id}`,
							jobId: id,
						});
					}
				}

				toast({
					title: "Site Visit Confirmed",
					description: `Visit scheduled for ${format(new Date(acceptedDate), "MMMM d, yyyy")}`,
				});
				invalidateJobsList();
				fetchJobDetails();
			} catch (error: unknown) {
				logger.error("Error accepting site visit:", error);
				toast({
					title: "Error",
					description: (error as Error).message,
					variant: "destructive",
				});
			} finally {
				setSubmittingSiteVisit(false);
			}
		},
		[siteVisitRequest, id, job, fetchJobDetails, invalidateJobsList],
	);

	const handleCancelSiteVisit = useCallback(async () => {
		if (!siteVisitRequest || !id) return;
		try {
			const wasCounteredByBuilder =
				siteVisitRequest.response_required_from === "subcontractor";
			const { error } = await supabase
				.from("site_visit_requests")
				.update({
					status: "rejected",
					response_required_from: null,
				})
				.eq("id", siteVisitRequest.id);
			if (error) throw error;
			if (job?.builder_id) {
				const builderUserId = await getUserIdFromProfileId(job.builder_id);
				if (builderUserId) {
					await createNotification({
						userId: builderUserId,
						type: "site_visit_rejected",
						title: "Site Visit Update",
						message: wasCounteredByBuilder
							? `The subcontractor declined your proposed site visit dates for "${job.title}".`
							: `The subcontractor cancelled the site visit request for "${job.title}".`,
						link: `/builder/jobs/${id}`,
						jobId: id,
					});
				}
			}
			toast({
				title: "Cancelled",
				description: wasCounteredByBuilder
					? "Site visit proposal declined"
					: "Site visit request cancelled",
			});
			setSiteVisitRequest(null);
			invalidateJobsList();
			fetchJobDetails();
		} catch (error: unknown) {
			toast({
				title: "Error",
				description: (error as Error).message,
				variant: "destructive",
			});
		}
	}, [siteVisitRequest, id, job, fetchJobDetails, invalidateJobsList]);

	const handleSubmitTimeLog = useCallback(
		async (data: {
			hours_worked: number;
			workers_count: number;
			work_date: Date;
			description: string;
			timesheet_file?: File;
			total_amount?: number;
			worker_details?: { id: string; rate: string; hours: string }[];
			material_items?: { description: string; amount: number }[];
			materials_margin_applied?: number;
			receipt_files?: File[];
		}) => {
			if (!profile || !id || !existingBid) return;
			if (submittingTimeLog) return;
			setSubmittingTimeLog(true);
			try {
				let timesheetUrl: string | null = null;
				const workDateStr = format(data.work_date, "yyyy-MM-dd");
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

				const attachmentPaths: string[] = [];
				if (data.receipt_files?.length) {
					for (let i = 0; i < data.receipt_files.length; i++) {
						const file = data.receipt_files[i];
						const ext = file.name.split(".").pop() || "";
						const fileName = `${profile.user_id}/${Date.now()}-receipt-${i}.${ext}`;
						const { error: uploadError } = await supabase.storage
							.from("swms-documents")
							.upload(fileName, file);
						if (!uploadError) attachmentPaths.push(fileName);
					}
				}

				let totalHours = data.hours_worked;
				let labourAmount = data.total_amount || 0;
				let workerDetailsJson: { id: string; name?: string; rate: number; hours: number }[] | null = null;
				let workersCount = data.workers_count;
				if (data.worker_details && data.worker_details.length > 0) {
					totalHours = data.worker_details.reduce(
						(sum, w) => sum + (Number.parseFloat(w.hours) || 0),
						0,
					);
					labourAmount = data.worker_details.reduce((sum, w) => {
						const rate = Number.parseFloat(w.rate) || 0;
						const hours = Number.parseFloat(w.hours) || 0;
						return sum + rate * hours;
					}, 0);
					workerDetailsJson = data.worker_details.map((w) => ({
						id: w.id,
						...(typeof (w as { name?: string }).name === "string" && (w as { name: string }).name.trim() !== ""
							? { name: (w as { name: string }).name.trim() }
							: {}),
						rate: Number.parseFloat(w.rate) || 0,
						hours: Number.parseFloat(w.hours) || 0,
					}));
					workersCount = workerDetailsJson.length;
				}
				const totalAmount = calculateTimeLogTotal({
					labourTotal: labourAmount,
					materialItems: data.material_items ?? [],
					materialsMarginApplied: data.materials_margin_applied ?? 0,
				});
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
					material_items:
						(data.material_items?.length ?? 0) > 0 ? data.material_items : [],
					materials_margin_applied: data.materials_margin_applied ?? 0,
					attachments: attachmentPaths.length > 0 ? attachmentPaths : [],
					updated_at: new Date().toISOString(),
				};
				if (pendingSameDay && pendingSameDay.length > 0) {
					const keepId = pendingSameDay[0].id;
					const duplicateIds = pendingSameDay.slice(1).map((x: { id: string }) => x.id);
					if (duplicateIds.length > 0) {
						await supabase.from("time_logs").delete().in("id", duplicateIds);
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
						});
					}
				}
				const logMessage =
					workersCount > 1
						? `${workersCount} workers, ${totalHours} total hours ($${totalAmount.toLocaleString()}) ${didInsert ? "submitted" : "updated"}`
						: `${totalHours} hours ($${totalAmount.toLocaleString()}) ${didInsert ? "submitted" : "updated"}`;
				toast({ title: "Time Logged", description: logMessage });
				invalidateJobsList();
				fetchJobDetails();
			} catch (error: unknown) {
				logger.error("Error logging time:", error);
				toast({
					title: "Error",
					description: (error as Error).message,
					variant: "destructive",
				});
			} finally {
				setSubmittingTimeLog(false);
			}
		},
		[profile, id, job, existingBid, submittingTimeLog, fetchJobDetails, invalidateJobsList],
	);

	const handleSubmitRateProgress = useCallback(
		async (data: {
			bid_rate_item_id: string;
			quantity_completed: number;
			work_date: Date;
			notes: string;
			receipt_files?: File[];
		}) => {
			if (!profile || !id || !existingBid) return;
			if (existingBid.status !== "accepted") return;
			if (existingBid.pricing_type !== "schedule_of_rates") return;

			if (submittingRateProgress) return;
			setSubmittingRateProgress(true);

			try {
				const receiptUrls: string[] = [];
				if (data.receipt_files && data.receipt_files.length > 0) {
					for (const file of data.receipt_files) {
						const fileExt = file.name.split(".").pop();
						const fileName = `${profile.user_id}/${Date.now()}-${Math.random().toString(36).slice(2)}-rate-progress.${fileExt}`;

						const { error: uploadError } = await supabase.storage
							.from("swms-documents")
							.upload(fileName, file);

						if (!uploadError) {
							const { data: urlData } = supabase.storage
								.from("swms-documents")
								.getPublicUrl(fileName);
							receiptUrls.push(urlData.publicUrl);
						}
					}
				}

				const workDateStr = format(data.work_date, "yyyy-MM-dd");
				const { error } = await supabase.from("rate_progress_logs").insert({
					job_id: id,
					bid_rate_item_id: data.bid_rate_item_id,
					subcontractor_id: profile.id,
					quantity_completed: data.quantity_completed,
					work_date: workDateStr,
					notes: data.notes || null,
					receipt_urls: receiptUrls.length > 0 ? receiptUrls : null,
					status: "pending",
				} as Record<string, unknown>);
				if (error) throw error;

				toast({
					title: "Progress logged",
					description: "Sent to builder for approval",
				});

				await fetchJobDetails();
			} catch (err: unknown) {
				logger.error("Error submitting rate progress:", err);
				toast({
					title: "Error",
					description:
						err instanceof Error
							? err.message
							: "Failed to submit progress",
					variant: "destructive",
				});
			} finally {
				setSubmittingRateProgress(false);
			}
		},
		[
			existingBid,
			fetchJobDetails,
			id,
			profile,
			submittingRateProgress,
		],
	);

	const openDisputeResponse = useCallback((dispute: DisputeDetails) => {
		setSelectedDispute(dispute);
		setDisputeResponseDialogOpen(true);
	}, []);

	const closeDisputeResponseDialog = useCallback((open: boolean) => {
		setDisputeResponseDialogOpen(open);
		if (!open) setSelectedDispute(null);
	}, []);

	const onDisputeResponseSuccess = useCallback(() => {
		refetchDisputes();
		invalidateJobsList();
		fetchJobDetails();
	}, [refetchDisputes, fetchJobDetails, invalidateJobsList]);

	const closeContractPreview = useCallback(() => {
		if (contractPreviewPdfUrl?.startsWith("blob:")) {
			URL.revokeObjectURL(contractPreviewPdfUrl);
		}
		setContractPreviewPdfUrl(null);
		setContractPreviewOpen(false);
	}, [contractPreviewPdfUrl]);

	const bidAccepted = existingBid?.status === "accepted";

	const hasExpiredInsurance = useMemo((): boolean => {
		const today = new Date().toISOString().split("T")[0];
		const plExpired =
			!!insuranceDetails.plExpiry && insuranceDetails.plExpiry < today;
		const wcExpired =
			!!insuranceDetails.wcExpiry && insuranceDetails.wcExpiry < today;
		return Boolean((bidInsurancePL && plExpired) || (bidInsuranceWC && wcExpired));
	}, [bidInsurancePL, bidInsuranceWC, insuranceDetails.plExpiry, insuranceDetails.wcExpiry]);

	return {
		// Data
		job,
		profile,
		loading,
		disputes,
		refetchDisputes,
		fetchJobDetails,
		// Bid & job state
		existingBid,
		milestones,
		timeLogs,
		siteVisitRequest,
		completionRequest,
		variations,
		signedImageUrls,
		// Form state
		bidAmount,
		setBidAmount,
		bidMessage,
		setBidMessage,
		inclusions,
		setInclusions,
		exclusions,
		setExclusions,
		estimatedDays,
		setEstimatedDays,
		hasWorkedWithBuilder,
		completedJobsWithBuilder,
		swmsFile,
		setSwmsFile,
		swmsUrl,
		setSwmsUrl,
		uploadingSwms,
		pricingType,
		setPricingType,
		hourlyRate,
		setHourlyRate,
		estimatedHours,
		setEstimatedHours,
		estimatedWorkers,
		setEstimatedWorkers,
		durationType,
		setDurationType,
		marginPercent,
		setMarginPercent,
		rateItems,
		setRateItems,
		scheduleOfRatesTotal,
		isGstInclusive,
		setIsGstInclusive,
		quoteValidityDays,
		setQuoteValidityDays,
		isGstRegistered,
		bidInsurancePL,
		setBidInsurancePL,
		bidInsuranceWC,
		setBidInsuranceWC,
		insuranceDetails,
		insuranceWarrantyAccepted,
		setInsuranceWarrantyAccepted,
		hasExpiredInsurance,
		proposedMilestones,
		setProposedMilestones,
		// Computed
		bidAmountNum,
		hourlyRateNum,
		estimatedHoursNum,
		estimatedWorkersNum,
		totalEstimatedHours,
		totalEstimatedAmount,
		gstBreakdown,
		commissionRule,
		commissionRate,
		payoutBreakdownItems,
		payoutBuilderPaysIncGst,
		payoutFeeIncGst,
		payoutYouGetPaidNet,
		bidAccepted,
		// Schedule of rates progress
		rateProgressLogs,
		bidRateItemsForProgress,
		submittingRateProgress,
		// Loading / submitting
		submitting,
		requestingCompletion,
		submittingTimeLog,
		processingMilestone,
		submittingSiteVisit,
		// Dialogs state
		siteVisitDialogOpen,
		setSiteVisitDialogOpen,
		myReview,
		otherReview,
		showBidConfirmDialog,
		setShowBidConfirmDialog,
		showScopeSkipDialog,
		setShowScopeSkipDialog,
		milestoneToComplete,
		showMilestoneCompleteDialog,
		setShowMilestoneCompleteDialog,
		showCompletionConfirm,
		setShowCompletionConfirm,
		variationDialogOpen,
		setVariationDialogOpen,
		refundRequestDialogOpen,
		setRefundRequestDialogOpen,
		disputeResponseDialogOpen,
		selectedDispute,
		setDisputeResponseDialogOpen,
		setSelectedDispute,
		// Handlers
		handleRequestHourlyJobCompletion,
		uploadSwmsFile,
		previewingContract,
		hasPreviewedContract,
		termsAccepted,
		setTermsAccepted,
		handlePreviewContract,
		handleBidFormSubmit,
		handleSubmitBid,
		handleWithdrawBid,
		handleOpenMilestoneComplete,
		handleMarkMilestoneComplete,
		handleSubmitSiteVisit,
		handleAcceptSiteVisit,
		handleCancelSiteVisit,
		handleSubmitTimeLog,
		handleSubmitRateProgress,
		openDisputeResponse,
		closeDisputeResponseDialog,
		onDisputeResponseSuccess,
		contractPreviewPdfUrl,
		contractPreviewOpen,
		closeContractPreview,
	};
}

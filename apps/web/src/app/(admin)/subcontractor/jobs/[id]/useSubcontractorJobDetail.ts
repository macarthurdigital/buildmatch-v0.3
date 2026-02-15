"use client";

import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useJobDisputes } from "@/hooks/useJobDisputes";
import { useJobRealtimeUpdates } from "@/hooks/useJobRealtimeUpdates";
import { toast as sonnerToast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getCommissionRate } from "@/lib/commission";
import {
	calculateCommissionWithGST,
	calculateGST,
} from "@/lib/gst";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import { canSubcontractorReceivePayments } from "@/lib/stripe-account";
import type { Bid, Job, Review } from "@/lib/types";
import type { JobMilestone } from "@/components/milestones/MilestoneList";
import type { ProposedMilestone } from "@/components/milestones/ProposedMilestonesForm";
import type { SiteVisitRequest } from "@/components/site-visits/SiteVisitStatus";
import type { TimeLog } from "@/components/time-tracking/TimeLogList";
import type { JobVariation } from "@/components/variations/VariationList";
import type { PayoutSummaryBreakdownItem } from "@/components/ui/payout-summary";
import type { DisputeDetails } from "@/components/disputes/DisputeStatusCard";
import type { Database } from "@/integrations/supabase/types";

type JobCompletionRequestRow =
	Database["public"]["Tables"]["job_completion_requests"]["Row"];

export type ExistingBid = Bid & {
	pricing_type?: string;
	hourly_rate?: number;
	estimated_hours?: number;
};

export function useSubcontractorJobDetail(id: string | undefined) {
	const router = useRouter();
	const { profile } = useAuth();
	const { disputes, refetch: refetchDisputes } = useJobDisputes(id);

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

	const [pricingType, setPricingType] = useState<"fixed" | "hourly">("fixed");
	const [hourlyRate, setHourlyRate] = useState("");
	const [estimatedHours, setEstimatedHours] = useState("");
	const [estimatedWorkers, setEstimatedWorkers] = useState("1");
	const [durationType, setDurationType] = useState<"hours" | "days" | "weeks">("hours");
	const [isGstInclusive, setIsGstInclusive] = useState(true);
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [completedJobsWithBuilder, setCompletedJobsWithBuilder] = useState(0);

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

	const fetchJobDetails = useCallback(async () => {
		if (!id) return;
		try {
			const { data: jobData } = await supabase
				.from("jobs")
				.select(
					"*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name, role)",
				)
				.eq("id", id)
				.maybeSingle();

			if (jobData) {
				setJob(jobData as Job);
				if (jobData.images && jobData.images.length > 0) {
					setSignedImageUrls(jobData.images);
				}
			}

			if (profile && jobData) {
				const { data: subProfile } = await supabase
					.from("subcontractor_profiles")
					.select("is_gst_registered")
					.eq("profile_id", profile.id)
					.maybeSingle();
				if (subProfile) {
					setIsGstRegistered((subProfile as { is_gst_registered?: boolean }).is_gst_registered ?? false);
				}

				const { data: previousJobs } = await supabase
					.from("bids")
					.select("id, job:jobs!inner(builder_id, status)")
					.eq("subcontractor_id", profile.id)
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
					.eq("subcontractor_id", profile.id)
					.maybeSingle();
				if (visitData) setSiteVisitRequest(visitData as SiteVisitRequest);

				const { data: bidData } = await supabase
					.from("bids")
					.select("*")
					.eq("job_id", id)
					.eq("subcontractor_id", profile.id)
					.maybeSingle();

				if (bidData && bidData.status !== "withdrawn") {
					const bid = bidData as Record<string, unknown>;
					setExistingBid(bid as ExistingBid);
					setBidAmount(String(bid.amount));
					setBidMessage((bid.message as string) || "");
					setInclusions((bid.inclusions as string) ?? "");
					setExclusions((bid.exclusions as string) ?? "");
					setEstimatedDays(bid.estimated_days != null ? String(bid.estimated_days) : "");
					setSwmsUrl((bid.swms_url as string) || null);
					setPricingType((bid.pricing_type as "fixed" | "hourly") || "fixed");
					setHourlyRate(bid.hourly_rate != null ? String(bid.hourly_rate) : "");
					setEstimatedHours(bid.estimated_hours != null ? String(bid.estimated_hours) : "");
					setIsGstInclusive((bid.is_gst_inclusive as boolean) ?? true);

					const { data: bidMilestonesData } = await supabase
						.from("bid_milestones")
						.select("*")
						.eq("bid_id", bid.id)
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

					if (bidData.status === "accepted") {
						const { data: milestonesData } = await supabase
							.from("job_milestones")
							.select("*")
							.eq("job_id", id)
							.order("order_index", { ascending: true });
						if (milestonesData) setMilestones(milestonesData as JobMilestone[]);

						if (bid.pricing_type === "hourly") {
							const { data: timeLogsData } = await supabase
								.from("time_logs")
								.select("*")
								.eq("bid_id", bid.id)
								.order("work_date", { ascending: false });
							if (timeLogsData) setTimeLogs(timeLogsData as TimeLog[]);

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

			if (profile) {
				const { data: reviewsData } = await supabase
					.from("reviews")
					.select("*")
					.eq("job_id", id);
				if (reviewsData) {
					const mine = reviewsData.find((r: { reviewer_id: string }) => r.reviewer_id === profile.id);
					const other = reviewsData.find((r: { reviewee_id: string }) => r.reviewee_id === profile.id);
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
	}, [id, profile]);

	useEffect(() => {
		if (id) fetchJobDetails();
	}, [id, profile, fetchJobDetails]);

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
		if (!existingBid || existingBid.status !== "accepted" || existingBid.pricing_type !== "hourly") return;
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
				description: "The builder has been notified to approve and close out the job.",
			});
		} catch (e: unknown) {
			logger.error("Failed to request hourly job completion", e);
			toast({
				title: "Error",
				description: (e as Error).message || "Could not send completion request",
				variant: "destructive",
			});
		} finally {
			setRequestingCompletion(false);
		}
	}, [profile, id, job, existingBid]);

	const hourlyRateNum = Number.parseFloat(hourlyRate) || 0;
	const estimatedHoursNum = Number.parseFloat(estimatedHours) || 0;
	const estimatedWorkersNum = Number.parseInt(estimatedWorkers) || 1;
	const durationMultiplier =
		durationType === "weeks" ? 40 : durationType === "days" ? 8 : 1;
	const totalEstimatedHours = estimatedHoursNum * durationMultiplier;
	const totalEstimatedAmount =
		hourlyRateNum * totalEstimatedHours * estimatedWorkersNum;
	const bidAmountNum =
		pricingType === "hourly"
			? totalEstimatedAmount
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
			let finalSwmsUrl = swmsUrl;
			if (swmsFile) finalSwmsUrl = await uploadSwmsFile();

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
				estimated_workers: pricingType === "hourly" ? estimatedWorkersNum : null,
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
						await createNotification({
							userId: builderUserId,
							type: "bid_received",
							title: "New Bid Received! 💰",
							message: `You received a new bid of $${(bidData as { amount: number }).amount.toLocaleString()} for "${job.title}"`,
							link: `/builder/jobs/${id}`,
							jobId: id,
							callerProfileId: profile.id,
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
			toast({
				title: "Success",
				description: existingBid ? "Your bid has been updated" : "Your bid has been submitted",
			});
			setSwmsFile(null);
			fetchJobDetails();
		} catch (error: unknown) {
			toast({
				title: "Error",
				description: (error as Error).message || "Failed to submit bid",
				variant: "destructive",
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
		uploadSwmsFile,
		fetchJobDetails,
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
	}, [existingBid]);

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
							callerProfileId: profile.id,
						});
					}
				}
				toast({
					title: "Milestone Marked Complete",
					description: `"${milestone.title}" sent to builder for review. They have 72 hours to approve or dispute.`,
				});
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
		[profile, job, id, fetchJobDetails],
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
					const { error } = await supabase.from("site_visit_requests").insert({
						job_id: id,
						subcontractor_id: profile.id,
						proposed_dates: dateStrings,
						subcontractor_notes: notes || null,
						time_slots: timeSlots || {},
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
		[profile, id, job, siteVisitRequest, fetchJobDetails],
	);

	const handleCancelSiteVisit = useCallback(async () => {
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
		} catch (error: unknown) {
			toast({
				title: "Error",
				description: (error as Error).message,
				variant: "destructive",
			});
		}
	}, [siteVisitRequest]);

	const handleSubmitTimeLog = useCallback(
		async (data: {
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
				let totalHours = data.hours_worked;
				let totalAmount = data.total_amount || 0;
				let workerDetailsJson: { id: string; rate: number; hours: number }[] | null = null;
				let workersCount = data.workers_count;
				if (data.worker_details && data.worker_details.length > 0) {
					totalHours = data.worker_details.reduce(
						(sum, w) => sum + (Number.parseFloat(w.hours) || 0),
						0,
					);
					totalAmount = data.worker_details.reduce((sum, w) => {
						const rate = Number.parseFloat(w.rate) || 0;
						const hours = Number.parseFloat(w.hours) || 0;
						return sum + rate * hours;
					}, 0);
					workerDetailsJson = data.worker_details.map((w) => ({
						id: w.id,
						rate: Number.parseFloat(w.rate) || 0,
						hours: Number.parseFloat(w.hours) || 0,
					}));
					workersCount = workerDetailsJson.length;
				}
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
		[profile, id, job, existingBid, submittingTimeLog, fetchJobDetails],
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
		fetchJobDetails();
	}, [refetchDisputes, fetchJobDetails]);

	const bidAccepted = existingBid?.status === "accepted";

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
		isGstInclusive,
		setIsGstInclusive,
		isGstRegistered,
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
		handleBidFormSubmit,
		handleSubmitBid,
		handleWithdrawBid,
		handleOpenMilestoneComplete,
		handleMarkMilestoneComplete,
		handleSubmitSiteVisit,
		handleCancelSiteVisit,
		handleSubmitTimeLog,
		openDisputeResponse,
		closeDisputeResponseDialog,
		onDisputeResponseSuccess,
	};
}

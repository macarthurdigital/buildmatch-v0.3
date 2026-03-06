"use client";
import { formatDistanceToNow } from "date-fns";
import { Clock, Eye, EyeOff, Star, TrendingUp, User } from "lucide-react";
import { useEffect, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import BlindReviewNotice from "@/components/reviews/BlindReviewNotice";
import CategoryRating from "@/components/reviews/CategoryRating";
import UserBadges from "@/components/reviews/UserBadges";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	BADGE_CONFIG,
	type Bid,
	BUILDER_AUTO_CATEGORIES,
	BUILDER_REVIEW_CATEGORIES,
	type BuilderReviewCategory,
	type Job,
	type PublicProfile,
	type Review,
	type UserBadge,
} from "@/lib/types";
import { BuilderProfileLink } from "@/components/profile/BuilderProfileLink";

type ReviewWithDetails = Review & { job?: Job; reviewer?: PublicProfile };
type CompletedJob = Job & { builder?: PublicProfile };

export default function SubcontractorReviews() {
	const { profile } = useAuth();
	const [reviews, setReviews] = useState<ReviewWithDetails[]>([]);
	const [pendingReviews, setPendingReviews] = useState<CompletedJob[]>([]);
	const [myBadges, setMyBadges] = useState<string[]>([]);
	const [loading, setLoading] = useState(true);
	const [stats, setStats] = useState({ avgRating: 0, totalReviews: 0 });
	const [selectedJob, setSelectedJob] = useState<CompletedJob | null>(null);
	const [comment, setComment] = useState("");
	const [submitting, setSubmitting] = useState(false);

	// Category ratings state - now supports half-star increments
	// NOTE: payment_on_time is auto-calculated, not manually rated
	const [categoryRatings, setCategoryRatings] = useState<
		Record<BuilderReviewCategory, number>
	>({
		site_readiness: 0,
		communication: 0,
	});
	const [autoPaymentRating, setAutoPaymentRating] = useState<number | null>(
		null,
	);
	const [showConfirmDialog, setShowConfirmDialog] = useState(false);

	useEffect(() => {
		if (profile) fetchData();
	}, [profile]);

	const fetchData = async () => {
		if (!profile) return;
		try {
			// Fetch reviews received by this subcontractor
			const { data: reviewsData } = await supabase
				.from("reviews")
				.select(
					"*, job:jobs(*), reviewer:profiles!reviews_reviewer_id_fkey(id, full_name, company_name, role)",
				)
				.eq("reviewee_id", profile.id)
				.order("created_at", { ascending: false });

			if (reviewsData) {
				const visibleReviews = reviewsData.filter((r) => r.is_visible);
				setReviews(reviewsData as unknown as ReviewWithDetails[]);
				const total = visibleReviews.length;
				const avg =
					total > 0
						? visibleReviews.reduce((sum, r) => sum + r.rating, 0) / total
						: 0;
				setStats({ avgRating: Math.round(avg * 10) / 10, totalReviews: total });
			}

			// Fetch badges
			const { data: badgesData } = await supabase
				.from("user_badges")
				.select("badge_type")
				.eq("profile_id", profile.id);

			if (badgesData) {
				setMyBadges(badgesData.map((b) => b.badge_type));
			}

			// Fetch completed jobs where subcontractor was accepted and hasn't reviewed yet
			const { data: bidsData } = await supabase
				.from("bids")
				.select(
					"job_id, jobs!inner(*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name, role))",
				)
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted");

			if (bidsData) {
				// Get completed jobs
				const completedJobs = bidsData
					.filter((bid: any) => bid.jobs?.status === "completed")
					.map((bid: any) => bid.jobs as CompletedJob);

				// Filter out jobs already reviewed by this subcontractor
				const { data: myReviews } = await supabase
					.from("reviews")
					.select("job_id")
					.eq("reviewer_id", profile.id);

				const reviewedJobIds = myReviews?.map((r) => r.job_id) || [];
				const pending = completedJobs.filter(
					(job) => !reviewedJobIds.includes(job.id),
				);
				setPendingReviews(pending);
			}
		} catch (error) {
			logger.error("Error fetching reviews:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleSubmitReview = async () => {
		if (!profile || !selectedJob || !selectedJob.builder) return;
		setSubmitting(true);

		// Calculate overall rating: manual categories (50% total)
		// Payment on time (50%) is auto-calculated by the database trigger
		const manualRatings = Object.values(categoryRatings);
		const avgManualRating =
			manualRatings.reduce((a, b) => a + b, 0) / manualRatings.length;
		const overallRating = Math.round(avgManualRating * 2) / 2; // Round to nearest 0.5

		try {
			// Insert the review with reveal_at set to 7 days from now
			const revealAt = new Date();
			revealAt.setDate(revealAt.getDate() + 7);

			const { data: review, error: reviewError } = await supabase
				.from("reviews")
				.insert({
					job_id: selectedJob.id,
					reviewer_id: profile.id,
					reviewee_id: selectedJob.builder_id,
					rating: overallRating,
					overall_rating: overallRating,
					comment: comment || null,
					reveal_at: revealAt.toISOString(),
				})
				.select("id")
				.single();

			if (reviewError) throw reviewError;

			// Insert category ratings (only manual categories - payment_on_time is auto-added by trigger)
			const categoryInserts = Object.entries(categoryRatings).map(
				([category, rating]) => ({
					review_id: review.id,
					category,
					rating,
				}),
			);

			const { error: categoryError } = await supabase
				.from("review_categories")
				.insert(categoryInserts);
			if (categoryError) throw categoryError;

			toast({
				title: "Success",
				description:
					"Review submitted successfully. It will be visible once the builder also submits their review.",
			});
			setSelectedJob(null);
			setCategoryRatings({
				site_readiness: 0,
				communication: 0,
			});
			setAutoPaymentRating(null);
			setComment("");
			fetchData();
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setSubmitting(false);
		}
	};

	const handleCategoryChange = (
		category: BuilderReviewCategory,
		rating: number,
	) => {
		setCategoryRatings((prev) => ({ ...prev, [category]: rating }));
	};

	// Calculate overall rating rounded to nearest 0.5
	const avgRating =
		Object.values(categoryRatings).reduce((a, b) => a + b, 0) /
		Object.values(categoryRatings).length;
	const overallRating = Math.round(avgRating * 2) / 2;

	return (
		<div className="space-y-6">
				<PageHeader
					title="My Reviews"
					description="See what builders say about your work"
				/>

				{/* Badges Section */}
				{myBadges.length > 0 && (
					<Card className="border-accent/20 bg-gradient-to-r from-accent/5 to-primary/5">
						<CardContent className="pt-6">
							<h3 className="mb-3 font-medium text-muted-foreground text-sm">
								Your Badges
							</h3>
							<UserBadges badges={myBadges} size="md" />
						</CardContent>
					</Card>
				)}

				<div className="grid gap-4 sm:grid-cols-2">
					<Card>
						<CardContent className="pt-6">
							<div className="flex items-center gap-4">
								<div className="rounded-lg bg-yellow-500/10 p-3">
									<Star className="h-6 w-6 fill-yellow-500 text-yellow-500" />
								</div>
								<div>
									<p className="font-bold text-3xl">{stats.avgRating || "-"}</p>
									<p className="text-muted-foreground text-sm">
										Average Rating
									</p>
								</div>
							</div>
						</CardContent>
					</Card>
					<Card>
						<CardContent className="pt-6">
							<div className="flex items-center gap-4">
								<div className="rounded-lg bg-primary/10 p-3">
									<TrendingUp className="h-6 w-6 text-primary" />
								</div>
								<div>
									<p className="font-bold text-3xl">{stats.totalReviews}</p>
									<p className="text-muted-foreground text-sm">
										Visible Reviews
									</p>
								</div>
							</div>
						</CardContent>
					</Card>
				</div>

				{/* Pending Reviews to Give */}
				{pendingReviews.length > 0 && (
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-lg">
								<Clock className="h-5 w-5 text-accent" />
								Rate Your Builders
							</CardTitle>
						</CardHeader>
						<CardContent>
							<BlindReviewNotice isSubmitted={false} isVisible={false} />
							<div className="mt-4 space-y-3">
								{pendingReviews.map((job) => (
									<div
										key={job.id}
										className="flex items-center justify-between rounded-lg border bg-card p-3"
									>
										<div>
											<p className="font-medium">{job.title}</p>
											<p className="text-muted-foreground text-sm">
												Builder:{" "}
												{job.builder?.id || (job as { builder_id?: string }).builder_id ? (
													<BuilderProfileLink
														profileId={
															job.builder?.id ??
															(job as { builder_id: string }).builder_id
														}
														displayName={
															job.builder?.full_name ?? job.builder?.company_name ?? "Builder"
														}
														companyName={
															job.builder?.company_name ?? null
														}
													/>
												) : (
													job.builder?.full_name
												)}
											</p>
										</div>
										<Button size="sm" onClick={() => setSelectedJob(job)}>
											Leave Review
										</Button>
									</div>
								))}
							</div>
						</CardContent>
					</Card>
				)}

				{/* Review Form */}
				{selectedJob && (
					<Card className="border-accent/30">
						<CardHeader>
							<CardTitle>Review for {selectedJob.title}</CardTitle>
							<p className="text-muted-foreground text-sm">
								Rate{" "}
								{selectedJob.builder?.id ||
								(selectedJob as { builder_id?: string }).builder_id ? (
									<BuilderProfileLink
										profileId={
											selectedJob.builder?.id ??
											(selectedJob as { builder_id: string }).builder_id
										}
										displayName={
											selectedJob.builder?.full_name ??
											selectedJob.builder?.company_name ??
											"Builder"
										}
										companyName={selectedJob.builder?.company_name ?? null}
									/>
								) : (
									selectedJob.builder?.full_name
								)}{" "}
								- Payment rating is auto-calculated
							</p>
						</CardHeader>
						<CardContent className="space-y-6">
							<BlindReviewNotice isSubmitted={false} isVisible={false} />

							{/* Auto-calculated Payment Rating */}
							<div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
								<div className="flex items-center justify-between">
									<div>
										<p className="font-medium text-emerald-800 dark:text-emerald-200">
											{BUILDER_AUTO_CATEGORIES.payment_on_time.label} (50%
											weight)
										</p>
										<p className="text-emerald-600 text-xs dark:text-emerald-400">
											{BUILDER_AUTO_CATEGORIES.payment_on_time.description}
										</p>
									</div>
									<div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
										<Star className="h-4 w-4 fill-current" />
										<span className="font-medium text-sm">Auto</span>
									</div>
								</div>
							</div>

							{/* Manual Category Ratings */}
							<div className="space-y-4 rounded-lg bg-muted/30 p-4">
								<h4 className="font-medium text-muted-foreground text-sm uppercase tracking-wide">
									Your Ratings (25% weight each)
								</h4>
								{(
									Object.entries(BUILDER_REVIEW_CATEGORIES) as [
										BuilderReviewCategory,
										{ label: string; description: string },
									][]
								).map(([category, config]) => (
									<CategoryRating
										key={category}
										category={category}
										label={config.label}
										description={config.description}
										rating={categoryRatings[category]}
										onChange={(rating) =>
											handleCategoryChange(category, rating)
										}
									/>
								))}
							</div>

							{/* Overall Rating Display */}
							<div className="flex items-center justify-between rounded-lg bg-accent/10 p-4">
								<div>
									<p className="font-medium">Overall Rating</p>
									<p className="text-muted-foreground text-sm">
										Calculated from category ratings
									</p>
								</div>
								<div className="flex items-center gap-2">
									<div className="flex gap-0.5">
										{[1, 2, 3, 4, 5].map((star) => {
											const isFull = overallRating >= star;
											const isHalf = !isFull && overallRating >= star - 0.5;
											return (
												<div key={star} className="relative">
													{isHalf ? (
														<div className="relative">
															<Star className="h-6 w-6 text-muted-foreground/40" />
															<div className="absolute inset-0 w-1/2 overflow-hidden">
																<Star className="h-6 w-6 fill-yellow-400 text-yellow-400" />
															</div>
														</div>
													) : (
														<Star
															className={`h-6 w-6 ${isFull ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/40"}`}
														/>
													)}
												</div>
											);
										})}
									</div>
									<span className="font-bold text-xl">
										{overallRating.toFixed(1)}
									</span>
								</div>
							</div>

							<div className="space-y-2">
								<Label htmlFor="comment">Additional Comments (optional)</Label>
								<Textarea
									id="comment"
									value={comment}
									onChange={(e) => setComment(e.target.value)}
									placeholder="Share your experience working with this builder..."
									rows={4}
								/>
							</div>

							<div className="flex gap-2">
								<Button variant="outline" onClick={() => setSelectedJob(null)}>
									Cancel
								</Button>
								<Button
									onClick={() => setShowConfirmDialog(true)}
									disabled={submitting}
								>
									{submitting ? "Submitting..." : "Submit Review"}
								</Button>
							</div>

							<AlertDialog
								open={showConfirmDialog}
								onOpenChange={setShowConfirmDialog}
							>
								<AlertDialogContent>
									<AlertDialogHeader>
										<AlertDialogTitle>Submit Review?</AlertDialogTitle>
										<AlertDialogDescription>
											Are you sure you want to submit this review? Once
											submitted, reviews cannot be edited. Your overall rating
											will be {overallRating.toFixed(1)} stars.
										</AlertDialogDescription>
									</AlertDialogHeader>
									<AlertDialogFooter>
										<AlertDialogCancel>Cancel</AlertDialogCancel>
										<AlertDialogAction
											onClick={() => {
												setShowConfirmDialog(false);
												handleSubmitReview();
											}}
										>
											Confirm Submission
										</AlertDialogAction>
									</AlertDialogFooter>
								</AlertDialogContent>
							</AlertDialog>
						</CardContent>
					</Card>
				)}

				<Card>
					<CardHeader>
						<CardTitle className="text-lg">Reviews Received</CardTitle>
					</CardHeader>
					<CardContent>
						{loading ? (
							<div className="space-y-3">
								{[1, 2, 3].map((i) => (
									<div
										key={i}
										className="h-24 animate-pulse rounded-lg bg-muted"
									/>
								))}
							</div>
						) : reviews.length === 0 ? (
							<div className="py-12 text-center">
								<Star className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
								<p className="text-muted-foreground">No reviews yet</p>
								<p className="mt-1 text-muted-foreground text-sm">
									Complete jobs to receive reviews from builders
								</p>
							</div>
						) : (
							<div className="space-y-4">
								{reviews.map((review) => (
									<div key={review.id} className="rounded-lg border p-4">
										<div className="flex items-start justify-between">
											<div className="flex items-center gap-3">
												<div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
													<User className="h-5 w-5 text-muted-foreground" />
												</div>
												<div>
													<p className="font-medium">
														{review.is_visible
															? review.reviewer?.full_name
															: "Hidden"}
													</p>
													<p className="text-muted-foreground text-sm">
														{review.reviewer?.company_name}
													</p>
												</div>
											</div>
											<div className="flex items-center gap-2">
												{review.is_visible ? (
													<Eye className="h-4 w-4 text-emerald-500" />
												) : (
													<EyeOff className="h-4 w-4 text-muted-foreground" />
												)}
												{review.is_visible && (
													<div className="flex items-center gap-1">
														{[1, 2, 3, 4, 5].map((star) => (
															<Star
																key={star}
																className={`h-4 w-4 ${star <= review.rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`}
															/>
														))}
													</div>
												)}
											</div>
										</div>
										<div className="mt-3 rounded-lg bg-secondary/50 p-3">
											<p className="font-medium text-muted-foreground text-sm">
												Job: {review.job?.title}
											</p>
										</div>
										{!review.is_visible ? (
											<p className="mt-2 text-amber-600 text-xs dark:text-amber-400">
												This review will be visible once you also submit your
												review for this job
											</p>
										) : review.comment ? (
											<p className="mt-3 text-foreground">{review.comment}</p>
										) : null}
										<p className="mt-2 text-muted-foreground text-xs">
											{formatDistanceToNow(new Date(review.created_at), {
												addSuffix: true,
											})}
										</p>
									</div>
								))}
							</div>
						)}
					</CardContent>
				</Card>
			</div>
	);
}

"use client";
import { formatDistanceToNow } from "date-fns";
import { Clock, Eye, EyeOff, Star, User } from "lucide-react";
import { useEffect, useState } from "react";
import BlindReviewNotice from "@/components/reviews/BlindReviewNotice";
import CategoryRating from "@/components/reviews/CategoryRating";
import ReviewCategoryDisplay from "@/components/reviews/ReviewCategoryDisplay";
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
import { useSiteManager } from "@/hooks/useSiteManager";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import {
	type Bid,
	type Job,
	type PublicProfile,
	type Review,
	type ReviewCategory,
	SUBCONTRACTOR_REVIEW_CATEGORIES,
	type SubcontractorReviewCategory,
} from "@/lib/types";

type ReviewWithDetails = Review & {
	job?: Job;
	reviewee?: PublicProfile;
	categories?: ReviewCategory[];
};
type ReceivedReview = Review & {
	job?: Job;
	reviewer?: PublicProfile;
	categories?: ReviewCategory[];
};
type CompletedJob = Job & {
	accepted_bid: (Omit<Bid, "subcontractor"> & {
		subcontractor: PublicProfile;
	})[];
};

export default function BuilderReviewsPage() {
	const { profile } = useAuth();
	const { isSiteManager, ownerProfileId } = useSiteManager();
	const effectiveProfileId =
		isSiteManager && ownerProfileId ? ownerProfileId : profile?.id;
	const [reviews, setReviews] = useState<ReviewWithDetails[]>([]);
	const [receivedReviews, setReceivedReviews] = useState<ReceivedReview[]>([]);
	const [pendingReviews, setPendingReviews] = useState<CompletedJob[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedJob, setSelectedJob] = useState<CompletedJob | null>(null);
	const [comment, setComment] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [categoryRatings, setCategoryRatings] = useState<
		Record<SubcontractorReviewCategory, number>
	>({
		job_quality: 0,
		cleanliness: 0,
		reliability_timeliness: 0,
		communication: 0,
	});
	const [showConfirmDialog, setShowConfirmDialog] = useState(false);

	useEffect(() => {
		if (effectiveProfileId) fetchData();
	}, [effectiveProfileId]);

	async function fetchData() {
		if (!effectiveProfileId) return;
		try {
			const { data: reviewsData } = await supabase
				.from("reviews")
				.select(
					"*, job:jobs(*), reviewee:profiles!reviews_reviewee_id_fkey(id, full_name, company_name, role)",
				)
				.eq("reviewer_id", effectiveProfileId)
				.order("created_at", { ascending: false });

			const { data: receivedData } = await supabase
				.from("reviews")
				.select(
					"*, job:jobs(*), reviewer:profiles!reviews_reviewer_id_fkey(id, full_name, company_name, role)",
				)
				.eq("reviewee_id", effectiveProfileId)
				.order("created_at", { ascending: false });

			const allReviewIds = [
				...(reviewsData || []).map((r) => r.id),
				...(receivedData || []).map((r) => r.id),
			];

			let categoriesData: {
				review_id: string;
				category: string;
				rating: number;
			}[] = [];
			if (allReviewIds.length > 0) {
				const { data } = await supabase
					.from("review_categories")
					.select("*")
					.in("review_id", allReviewIds);
				categoriesData = (data as typeof categoriesData) || [];
			}

			if (reviewsData && reviewsData.length > 0) {
				const reviewsWithCategories = reviewsData.map((review) => ({
					...review,
					categories: categoriesData.filter((c) => c.review_id === review.id),
				}));
				setReviews(reviewsWithCategories as unknown as ReviewWithDetails[]);
			} else {
				setReviews([]);
			}

			if (receivedData && receivedData.length > 0) {
				const receivedWithCategories = receivedData.map((review) => ({
					...review,
					categories: categoriesData.filter((c) => c.review_id === review.id),
				}));
				setReceivedReviews(
					receivedWithCategories as unknown as ReceivedReview[],
				);
			} else {
				setReceivedReviews([]);
			}

			const { data: jobsData } = await supabase
				.from("jobs")
				.select(
					"*, accepted_bid:bids!inner(*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, role))",
				)
				.eq("builder_id", effectiveProfileId)
				.eq("status", "completed")
				.eq("bids.status", "accepted");

			if (jobsData && reviewsData) {
				const reviewedJobIds = reviewsData.map((r) => r.job_id);
				const pending = (jobsData as unknown as CompletedJob[]).filter(
					(job) => !reviewedJobIds.includes(job.id),
				);
				setPendingReviews(pending);
			}
		} catch (error) {
			logger.error("Error fetching reviews:", error);
		} finally {
			setLoading(false);
		}
	}

	async function handleSubmitReview() {
		if (!profile || !selectedJob) return;
		setSubmitting(true);
		const subcontractor = selectedJob.accepted_bid[0]?.subcontractor;
		if (!subcontractor) return;

		const avgRating =
			Object.values(categoryRatings).reduce((a, b) => a + b, 0) /
			Object.values(categoryRatings).length;
		const overallRating = Math.round(avgRating * 2) / 2;

		try {
			const revealAt = new Date();
			revealAt.setDate(revealAt.getDate() + 7);

			const { data: review, error: reviewError } = await supabase
				.from("reviews")
				.insert({
					job_id: selectedJob.id,
					reviewer_id: profile.id,
					reviewee_id: subcontractor.id,
					rating: overallRating,
					overall_rating: overallRating,
					comment: comment || null,
					reveal_at: revealAt.toISOString(),
				})
				.select("id")
				.single();

			if (reviewError) throw reviewError;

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

			const subUserId = await getUserIdFromProfileId(subcontractor.id);
			if (subUserId) {
				await createNotification({
					userId: subUserId,
					type: "review_received",
					title: "New Review Received",
					message: `${profile.company_name || profile.full_name} has submitted a review for "${selectedJob.title}".`,
					link: "/subcontractor/reviews",
					jobId: selectedJob.id,
				});
			}

			toast({
				title: "Success",
				description:
					"Review submitted successfully. It will be visible once the subcontractor also submits their review.",
			});
			setSelectedJob(null);
			setCategoryRatings({
				job_quality: 0,
				cleanliness: 0,
				reliability_timeliness: 0,
				communication: 0,
			});
			setComment("");
			fetchData();
		} catch (error) {
			toast({
				title: "Error",
				description: (error as Error).message,
				variant: "destructive",
			});
		} finally {
			setSubmitting(false);
		}
	}

	const handleCategoryChange = (
		category: SubcontractorReviewCategory,
		rating: number,
	) => {
		setCategoryRatings((prev) => ({ ...prev, [category]: rating }));
	};

	const avgRating =
		Object.values(categoryRatings).reduce((a, b) => a + b, 0) /
		Object.values(categoryRatings).length;
	const overallRating = Math.round(avgRating * 2) / 2;

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Reviews</h1>
				<p className="text-muted-foreground">
					{isSiteManager
						? "Company reviews from completed jobs"
						: "Rate subcontractors for completed jobs"}
				</p>
			</div>

			{!isSiteManager && pendingReviews.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<Clock className="h-5 w-5 text-accent" />
							Pending Reviews
						</CardTitle>
					</CardHeader>
					<CardContent>
						<BlindReviewNotice isSubmitted={false} isVisible={false} />
						<div className="mt-4 space-y-3">
							{pendingReviews.map((job) => {
								const subcontractor = job.accepted_bid[0]?.subcontractor;
								return (
									<div
										key={job.id}
										className="flex items-center justify-between rounded-lg border bg-card p-3"
									>
										<div>
											<p className="font-medium">{job.title}</p>
											<p className="text-muted-foreground text-sm">
												Completed by {subcontractor?.full_name}
											</p>
										</div>
										<Button size="sm" onClick={() => setSelectedJob(job)}>
											Leave Review
										</Button>
									</div>
								);
							})}
						</div>
					</CardContent>
				</Card>
			)}

			{!isSiteManager && selectedJob && (
				<Card className="border-accent/30">
					<CardHeader>
						<CardTitle>Review for {selectedJob.title}</CardTitle>
						<p className="text-muted-foreground text-sm">
							Rate {selectedJob.accepted_bid[0]?.subcontractor?.full_name}{" "}
							across 4 categories
						</p>
					</CardHeader>
					<CardContent className="space-y-6">
						<BlindReviewNotice isSubmitted={false} isVisible={false} />
						<div className="space-y-4 rounded-lg bg-muted/30 p-4">
							<h4 className="font-medium text-muted-foreground text-sm uppercase tracking-wide">
								Category Ratings
							</h4>
							{(
								Object.entries(SUBCONTRACTOR_REVIEW_CATEGORIES) as [
									SubcontractorReviewCategory,
									{ label: string; description: string },
								][]
							).map(([category, config]) => (
								<CategoryRating
									key={category}
									category={category}
									label={config.label}
									description={config.description}
									rating={categoryRatings[category]}
									onChange={(rating) => handleCategoryChange(category, rating)}
								/>
							))}
						</div>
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
								placeholder="Share your experience working with this subcontractor..."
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
										Are you sure you want to submit this review? Once submitted,
										reviews cannot be edited. Your overall rating will be{" "}
										{overallRating.toFixed(1)} stars.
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
					<CardTitle className="text-lg">Your Reviews</CardTitle>
				</CardHeader>
				<CardContent>
					{loading ? (
						<div className="space-y-3">
							{[1, 2, 3].map((i) => (
								<div
									key={i}
									className="h-20 animate-pulse rounded-lg bg-muted"
								/>
							))}
						</div>
					) : reviews.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground">
							No reviews yet
						</p>
					) : (
						<div className="space-y-4">
							{reviews.map((review) => (
								<div
									key={review.id}
									className="space-y-3 rounded-lg border p-4"
								>
									<div className="flex items-start justify-between">
										<div className="flex items-center gap-3">
											<div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
												<User className="h-5 w-5 text-muted-foreground" />
											</div>
											<div>
												<p className="font-medium">
													{review.reviewee?.full_name}
												</p>
												<p className="text-muted-foreground text-sm">
													{review.job?.title}
												</p>
											</div>
										</div>
										<div className="flex items-center gap-2">
											{review.is_visible ? (
												<Eye className="h-4 w-4 text-emerald-500" />
											) : (
												<EyeOff className="h-4 w-4 text-muted-foreground" />
											)}
											<div className="flex items-center gap-1">
												{[1, 2, 3, 4, 5].map((star) => (
													<Star
														key={star}
														className={`h-4 w-4 ${star <= (review.rating ?? 0) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`}
													/>
												))}
											</div>
										</div>
									</div>
									{!review.is_visible && (
										<p className="text-amber-600 text-xs dark:text-amber-400">
											Hidden until both parties submit reviews
										</p>
									)}
									{review.categories && review.categories.length > 0 && (
										<div className="pt-2">
											<p className="mb-2 font-medium text-muted-foreground text-xs">
												Rating Breakdown
											</p>
											<ReviewCategoryDisplay
												categories={review.categories}
												reviewerRole="builder"
											/>
										</div>
									)}
									{review.is_visible && review.comment && (
										<p className="text-muted-foreground">{review.comment}</p>
									)}
									<p className="text-muted-foreground text-xs">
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

			<Card>
				<CardHeader>
					<CardTitle className="text-lg">Reviews About You</CardTitle>
					<p className="text-muted-foreground text-sm">
						What subcontractors say about working with you
					</p>
				</CardHeader>
				<CardContent>
					{loading ? (
						<div className="space-y-3">
							{[1, 2, 3].map((i) => (
								<div
									key={i}
									className="h-20 animate-pulse rounded-lg bg-muted"
								/>
							))}
						</div>
					) : receivedReviews.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground">
							No reviews yet
						</p>
					) : (
						<div className="space-y-4">
							{receivedReviews.map((review) => (
								<div
									key={review.id}
									className="space-y-3 rounded-lg border p-4"
								>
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
													{review.job?.title}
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
															className={`h-4 w-4 ${star <= (review.rating ?? 0) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`}
														/>
													))}
												</div>
											)}
										</div>
									</div>
									{!review.is_visible && (
										<p className="text-amber-600 text-xs dark:text-amber-400">
											This review will be visible once you also submit your
											review for this job
										</p>
									)}
									{review.is_visible &&
										review.categories &&
										review.categories.length > 0 && (
											<div className="pt-2">
												<p className="mb-2 font-medium text-muted-foreground text-xs">
													Rating Breakdown
												</p>
												<ReviewCategoryDisplay
													categories={review.categories}
													reviewerRole="subcontractor"
												/>
											</div>
										)}
									{review.is_visible && review.comment && (
										<p className="text-muted-foreground">{review.comment}</p>
									)}
									<p className="text-muted-foreground text-xs">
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

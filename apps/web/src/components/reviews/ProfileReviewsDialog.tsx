"use client";
import { format } from "date-fns";
import { Briefcase, Calendar, Star, User } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	BUILDER_AUTO_CATEGORIES,
	BUILDER_REVIEW_CATEGORIES,
	SUBCONTRACTOR_REVIEW_CATEGORIES,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface Review {
	id: string;
	rating: number;
	overall_rating: number | null;
	comment: string | null;
	created_at: string;
	is_visible: boolean;
	job: {
		title: string;
	} | null;
	reviewer: {
		full_name: string;
		company_name: string | null;
		role: string;
	} | null;
	categories: {
		category: string;
		rating: number;
	}[];
}

interface CategoryAverage {
	category: string;
	average: number;
	count: number;
}

interface ProfileReviewsDialogProps {
	profileId: string;
	profileName?: string;
	trigger: React.ReactNode;
}

// Combine all category labels for display
const CATEGORY_LABELS: Record<string, string> = {
	// Subcontractor categories (rated by builders)
	job_quality: SUBCONTRACTOR_REVIEW_CATEGORIES.job_quality.label,
	cleanliness: SUBCONTRACTOR_REVIEW_CATEGORIES.cleanliness.label,
	reliability_timeliness:
		SUBCONTRACTOR_REVIEW_CATEGORIES.reliability_timeliness.label,
	communication: "Communication",
	// Builder categories (rated by subcontractors) - only 3 valid categories
	site_readiness: BUILDER_REVIEW_CATEGORIES.site_readiness.label,
	payment_on_time: BUILDER_AUTO_CATEGORIES.payment_on_time.label,
	// Legacy category
	site_readiness_communication: "Site Readiness / Communication",
};

// Valid builder categories (for filtering display)
const VALID_BUILDER_CATEGORIES = [
	"site_readiness",
	"communication",
	"payment_on_time",
];
const VALID_SUBCONTRACTOR_CATEGORIES = [
	"job_quality",
	"cleanliness",
	"reliability_timeliness",
	"communication",
];

export default function ProfileReviewsDialog({
	profileId,
	profileName,
	trigger,
}: ProfileReviewsDialogProps) {
	const [open, setOpen] = useState(false);
	const [reviews, setReviews] = useState<Review[]>([]);
	const [categoryAverages, setCategoryAverages] = useState<CategoryAverage[]>(
		[],
	);
	const [loading, setLoading] = useState(false);
	const [overallAvg, setOverallAvg] = useState(0);

	useEffect(() => {
		if (open && profileId) {
			fetchReviews();
		}
	}, [open, profileId]);

	const fetchReviews = async () => {
		setLoading(true);
		try {
			// Fetch reviews for this profile
			const { data: reviewsData, error } = await supabase
				.from("reviews")
				.select(`
          id,
          rating,
          overall_rating,
          comment,
          created_at,
          is_visible,
          job:jobs(title),
          reviewer:profiles!reviews_reviewer_id_fkey(full_name, company_name, role)
        `)
				.eq("reviewee_id", profileId)
				.eq("is_visible", true)
				.order("created_at", { ascending: false });

			if (error) throw error;

			// Fetch category ratings for these reviews
			const reviewIds = (reviewsData || []).map((r) => r.id);
			const { data: categoriesData } = await supabase
				.from("review_categories")
				.select("review_id, category, rating")
				.in("review_id", reviewIds);

			// Map categories to reviews
			const reviewsWithCategories = (reviewsData || []).map((review) => ({
				...review,
				categories: (categoriesData || []).filter(
					(c) => c.review_id === review.id,
				),
			})) as Review[];

			setReviews(reviewsWithCategories);

			// Calculate overall average
			if (reviewsWithCategories.length > 0) {
				const avg =
					reviewsWithCategories.reduce(
						(sum, r) => sum + (r.overall_rating || r.rating),
						0,
					) / reviewsWithCategories.length;
				setOverallAvg(avg);
			}

			// Calculate category averages
			const categoryMap = new Map<string, { total: number; count: number }>();
			(categoriesData || []).forEach((cat) => {
				const existing = categoryMap.get(cat.category) || {
					total: 0,
					count: 0,
				};
				categoryMap.set(cat.category, {
					total: existing.total + cat.rating,
					count: existing.count + 1,
				});
			});

			const averages: CategoryAverage[] = [];
			categoryMap.forEach((value, key) => {
				averages.push({
					category: key,
					average: value.total / value.count,
					count: value.count,
				});
			});
			setCategoryAverages(averages.sort((a, b) => b.average - a.average));
		} catch (error) {
			logger.error("Error fetching reviews:", error);
		} finally {
			setLoading(false);
		}
	};

	const renderStars = (rating: number, size: "sm" | "md" = "sm") => {
		const stars = [];
		const fullStars = Math.floor(rating);
		const hasHalf = rating % 1 >= 0.5;
		const sizeClass = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";

		for (let i = 0; i < 5; i++) {
			if (i < fullStars) {
				stars.push(
					<Star
						key={i}
						className={cn(sizeClass, "fill-yellow-500 text-yellow-500")}
					/>,
				);
			} else if (i === fullStars && hasHalf) {
				stars.push(
					<Star
						key={i}
						className={cn(sizeClass, "fill-yellow-500/50 text-yellow-500")}
					/>,
				);
			} else {
				stars.push(
					<Star
						key={i}
						className={cn(sizeClass, "text-muted-foreground/30")}
					/>,
				);
			}
		}
		return <div className="flex gap-0.5">{stars}</div>;
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<button className="cursor-pointer transition-opacity hover:opacity-80">
					{trigger}
				</button>
			</DialogTrigger>
			<DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<User className="h-5 w-5" />
						{profileName ? `${profileName}'s Reviews` : "Reviews"}
					</DialogTitle>
				</DialogHeader>

				{loading ? (
					<div className="space-y-4">
						<Skeleton className="h-20 w-full" />
						<Skeleton className="h-32 w-full" />
						<Skeleton className="h-32 w-full" />
					</div>
				) : reviews.length === 0 ? (
					<div className="py-8 text-center text-muted-foreground">
						<Star className="mx-auto mb-3 h-12 w-12 text-muted-foreground/30" />
						<p>No reviews yet</p>
					</div>
				) : (
					<div className="space-y-6">
						{/* Overall Summary */}
						<div className="rounded-lg bg-secondary/50 p-4">
							<div className="mb-3 flex items-center justify-between">
								<div className="flex items-center gap-3">
									<div className="font-bold text-3xl">
										{overallAvg.toFixed(1)}
									</div>
									{renderStars(overallAvg, "md")}
								</div>
								<Badge variant="secondary">
									{reviews.length} review{reviews.length !== 1 ? "s" : ""}
								</Badge>
							</div>

							{/* Category Breakdown */}
							{categoryAverages.length > 0 && (
								<div className="mt-4 space-y-2">
									<p className="font-medium text-muted-foreground text-sm">
										Rating Breakdown
									</p>
									<div className="grid grid-cols-2 gap-2">
										{categoryAverages.map((cat) => (
											<div
												key={cat.category}
												className="flex items-center justify-between text-sm"
											>
												<span className="truncate text-muted-foreground">
													{CATEGORY_LABELS[cat.category] || cat.category}
												</span>
												<div className="flex items-center gap-1.5">
													<Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
													<span className="font-medium">
														{cat.average.toFixed(1)}
													</span>
												</div>
											</div>
										))}
									</div>
								</div>
							)}
						</div>

						{/* Individual Reviews */}
						<div className="space-y-4">
							<p className="font-medium text-sm">All Reviews</p>
							{reviews.map((review) => (
								<div
									key={review.id}
									className="space-y-3 rounded-lg border p-4"
								>
									<div className="flex items-start justify-between">
										<div>
											<div className="flex items-center gap-2">
												{renderStars(review.overall_rating || review.rating)}
												<span className="font-semibold text-sm">
													{(review.overall_rating || review.rating).toFixed(1)}
												</span>
											</div>
											<p className="mt-1 text-muted-foreground text-xs">
												by{" "}
												{review.reviewer?.company_name ||
													review.reviewer?.full_name ||
													"Anonymous"}
											</p>
										</div>
										<div className="flex items-center gap-1 text-muted-foreground text-xs">
											<Calendar className="h-3 w-3" />
											{format(new Date(review.created_at), "MMM yyyy")}
										</div>
									</div>

									{review.job && (
										<div className="flex items-center gap-1.5 text-muted-foreground text-xs">
											<Briefcase className="h-3 w-3" />
											{review.job.title}
										</div>
									)}

									{review.comment && (
										<p className="text-foreground text-sm">{review.comment}</p>
									)}

									{/* Category ratings for this review */}
									{review.categories.length > 0 && (
										<div className="flex flex-wrap gap-2 border-t pt-2">
											{review.categories.map((cat) => (
												<Badge
													key={cat.category}
													variant="outline"
													className="text-xs"
												>
													{CATEGORY_LABELS[cat.category] || cat.category}:{" "}
													{cat.rating}
												</Badge>
											))}
										</div>
									)}
								</div>
							))}
						</div>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

"use client";
import { format } from "date-fns";
import { Briefcase, Building2, Calendar, FileText, Star } from "lucide-react";
import { useEffect, useState } from "react";
import PaysOnTimeBadge from "@/components/reviews/PaysOnTimeBadge";
import { Badge } from "@/components/ui/badge";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useBuilderPaymentRating } from "@/hooks/useBuilderPaymentRating";
import { useProfileRating } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	BUILDER_AUTO_CATEGORIES,
	BUILDER_REVIEW_CATEGORIES,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type ContactAccessLevel = "limited" | "partial" | "full";

interface BuilderProfileDialogProps {
	builderProfileId: string;
	trigger: React.ReactNode;
	accessLevel?: ContactAccessLevel;
}

interface BuilderPublicProfile {
	id: string;
	full_name: string;
	company_name: string | null;
	bio: string | null;
	company_documents: string[] | null;
}

interface Review {
	id: string;
	rating: number;
	overall_rating: number | null;
	comment: string | null;
	created_at: string;
	job: { title: string } | null;
	reviewer: {
		full_name: string;
		company_name: string | null;
		role: string;
	} | null;
	categories: { category: string; rating: number }[];
}

const CATEGORY_LABELS: Record<string, string> = {
	site_readiness: BUILDER_REVIEW_CATEGORIES.site_readiness.label,
	communication: "Communication",
	payment_on_time: BUILDER_AUTO_CATEGORIES.payment_on_time.label,
};

const VALID_CATEGORIES = ["site_readiness", "communication", "payment_on_time"];

export default function BuilderProfileDialog({
	builderProfileId,
	trigger,
	accessLevel = "full",
}: BuilderProfileDialogProps) {
	const [open, setOpen] = useState(false);
	const [loading, setLoading] = useState(false);
	const [data, setData] = useState<BuilderPublicProfile | null>(null);
	const [reviews, setReviews] = useState<Review[]>([]);
	const [categoryAverages, setCategoryAverages] = useState<
		{ category: string; average: number; count: number }[]
	>([]);
	const rating = useProfileRating(builderProfileId);
	const paymentRating = useBuilderPaymentRating(builderProfileId);

	useEffect(() => {
		if (!open || !builderProfileId) return;
		void fetchAll();
	}, [open, builderProfileId]);

	const fetchAll = async () => {
		setLoading(true);
		try {
			// Fetch profile + reviews in parallel
			const [profileRes, reviewsRes] = await Promise.all([
				supabase.rpc("get_builder_public_profile", {
					p_builder_profile_id: builderProfileId,
				}),
				supabase
					.from("reviews")
					.select(`
            id, rating, overall_rating, comment, created_at, is_visible,
            job:jobs(title),
            reviewer:profiles!reviews_reviewer_id_fkey(full_name, company_name, role)
          `)
					.eq("reviewee_id", builderProfileId)
					.eq("is_visible", true)
					.order("created_at", { ascending: false }),
			]);

			if (profileRes.error) throw profileRes.error;
			setData((profileRes.data as any)?.[0] ?? null);

			const reviewIds = (reviewsRes.data || []).map((r) => r.id);
			let categoriesData: any[] = [];
			if (reviewIds.length > 0) {
				const { data: cats } = await supabase
					.from("review_categories")
					.select("review_id, category, rating")
					.in("review_id", reviewIds);
				categoriesData = cats || [];
			}

			const reviewsWithCats = (reviewsRes.data || []).map((r) => ({
				...r,
				categories: categoriesData.filter((c) => c.review_id === r.id),
			})) as Review[];

			setReviews(reviewsWithCats);

			// Category averages
			const catMap = new Map<string, { total: number; count: number }>();
			categoriesData.forEach((cat) => {
				if (!VALID_CATEGORIES.includes(cat.category)) return;
				const ex = catMap.get(cat.category) || { total: 0, count: 0 };
				catMap.set(cat.category, {
					total: ex.total + cat.rating,
					count: ex.count + 1,
				});
			});
			const avgs: { category: string; average: number; count: number }[] = [];
			catMap.forEach((v, k) =>
				avgs.push({ category: k, average: v.total / v.count, count: v.count }),
			);
			setCategoryAverages(avgs.sort((a, b) => b.average - a.average));
		} catch (e) {
			logger.error("Error fetching builder profile:", e);
			setData(null);
		} finally {
			setLoading(false);
		}
	};

	const displayName = data?.company_name || data?.full_name || "Builder";

	const renderStars = (r: number, size: "sm" | "md" = "sm") => {
		const stars = [];
		const full = Math.floor(r);
		const half = r % 1 >= 0.5;
		const cls = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";
		for (let i = 0; i < 5; i++) {
			if (i < full)
				stars.push(
					<Star
						key={i}
						className={cn(cls, "fill-yellow-500 text-yellow-500")}
					/>,
				);
			else if (i === full && half)
				stars.push(
					<Star
						key={i}
						className={cn(cls, "fill-yellow-500/50 text-yellow-500")}
					/>,
				);
			else
				stars.push(
					<Star key={i} className={cn(cls, "text-muted-foreground/30")} />,
				);
		}
		return <div className="flex gap-0.5">{stars}</div>;
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>{trigger}</DialogTrigger>
			<DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
				<DialogHeader>
					<DialogTitle className="flex flex-wrap items-center gap-2">
						<Building2 className="h-5 w-5" />
						{displayName}
						{paymentRating.paysOnTime && (
							<PaysOnTimeBadge
								avgRating={paymentRating.avgRating}
								avgDaysToPay={paymentRating.avgDaysToPay}
								size="sm"
							/>
						)}
					</DialogTitle>
				</DialogHeader>

				{loading ? (
					<div className="space-y-4">
						<Skeleton className="h-6 w-2/3" />
						<Skeleton className="h-20 w-full" />
					</div>
				) : !data ? (
					<div className="text-muted-foreground text-sm">
						Profile unavailable.
					</div>
				) : (
					<div className="space-y-5">
						{/* Builder Info */}
						<div>
							<div className="font-medium text-foreground text-sm">
								{data.full_name}
							</div>
							{accessLevel !== "limited" && data.company_name && (
								<div className="text-muted-foreground text-sm">
									{data.company_name}
								</div>
							)}
						</div>

						{data.bio && (
							<div className="rounded-lg border border-border p-3">
								<div className="mb-1 font-medium text-muted-foreground text-xs">
									About
								</div>
								<div className="whitespace-pre-wrap text-foreground text-sm">
									{data.bio}
								</div>
							</div>
						)}

						{/* Rating Summary — single section with all 3 metrics */}
						{(rating.totalReviews > 0 || paymentRating.totalPayments > 0) && (
							<div className="space-y-4 rounded-lg bg-secondary/50 p-4">
								{/* Overall */}
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-3">
										<div className="font-bold text-3xl">
											{rating.totalReviews > 0
												? rating.avgRating.toFixed(1)
												: "—"}
										</div>
										{rating.totalReviews > 0 &&
											renderStars(rating.avgRating, "md")}
									</div>
									<Badge variant="secondary">
										{rating.totalReviews} review
										{rating.totalReviews !== 1 ? "s" : ""}
									</Badge>
								</div>

								{/* Category Breakdown */}
								{categoryAverages.length > 0 && (
									<div className="space-y-2">
										<p className="font-medium text-muted-foreground text-sm">
											Rating Breakdown
										</p>
										<div className="space-y-1.5">
											{categoryAverages.map((cat) => (
												<div
													key={cat.category}
													className="flex items-center justify-between text-sm"
												>
													<span className="text-muted-foreground">
														{CATEGORY_LABELS[cat.category] || cat.category}
													</span>
													<div className="flex items-center gap-1.5">
														{renderStars(cat.average)}
														<span className="w-8 text-right font-medium">
															{cat.average.toFixed(1)}
														</span>
													</div>
												</div>
											))}
										</div>
									</div>
								)}

								{/* Payment speed info if not already in category averages */}
								{!categoryAverages.some(
									(c) => c.category === "payment_on_time",
								) &&
									paymentRating.totalPayments > 0 &&
									paymentRating.avgRating !== null && (
										<div className="flex items-center justify-between border-border/50 border-t pt-2 text-sm">
											<span className="text-muted-foreground">
												Paid on Time
											</span>
											<div className="flex items-center gap-1.5">
												{renderStars(paymentRating.avgRating)}
												<span className="w-8 text-right font-medium">
													{paymentRating.avgRating.toFixed(1)}
												</span>
											</div>
										</div>
									)}
							</div>
						)}

						{/* Individual Reviews */}
						{reviews.length > 0 && (
							<div className="space-y-3">
								<p className="font-medium text-sm">All Reviews</p>
								{reviews.map((review) => (
									<div
										key={review.id}
										className="space-y-2 rounded-lg border p-3"
									>
										<div className="flex items-start justify-between">
											<div>
												<div className="flex items-center gap-2">
													{renderStars(review.overall_rating || review.rating)}
													<span className="font-semibold text-sm">
														{(review.overall_rating || review.rating).toFixed(
															1,
														)}
													</span>
												</div>
												<p className="mt-0.5 text-muted-foreground text-xs">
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
											<p className="text-foreground text-sm">
												{review.comment}
											</p>
										)}

										{/* Per-review category breakdown including payment */}
										{review.categories.filter((c) =>
											VALID_CATEGORIES.includes(c.category),
										).length > 0 && (
											<div className="flex flex-wrap gap-2 border-t pt-2">
												{review.categories
													.filter((c) => VALID_CATEGORIES.includes(c.category))
													.map((cat) => (
														<Badge
															key={cat.category}
															variant="outline"
															className="gap-1 text-xs"
														>
															{CATEGORY_LABELS[cat.category] || cat.category}
															<Star className="h-2.5 w-2.5 fill-yellow-500 text-yellow-500" />
															{cat.rating}
														</Badge>
													))}
											</div>
										)}
									</div>
								))}
							</div>
						)}

						{/* Company Documents */}
						{accessLevel !== "limited" &&
							data.company_documents &&
							data.company_documents.length > 0 && (
								<div className="rounded-lg border border-border p-3">
									<div className="mb-2 font-medium text-muted-foreground text-xs">
										Company Photos & Documents
									</div>
									<div className="grid grid-cols-3 gap-2">
										{data.company_documents.slice(0, 6).map((url, index) => {
											const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
											return isImage ? (
												<a
													key={index}
													href={url}
													target="_blank"
													rel="noopener noreferrer"
													className="block overflow-hidden rounded-md border border-border transition-colors hover:border-primary"
												>
													<img
														src={url}
														alt={`Company photo ${index + 1}`}
														className="h-16 w-full object-cover"
													/>
												</a>
											) : (
												<a
													key={index}
													href={url}
													target="_blank"
													rel="noopener noreferrer"
													className="flex h-16 items-center justify-center rounded-md border border-border bg-muted/30 transition-colors hover:border-primary"
												>
													<FileText className="h-5 w-5 text-muted-foreground" />
												</a>
											);
										})}
									</div>
									{data.company_documents.length > 6 && (
										<div className="mt-2 text-muted-foreground text-xs">
											+{data.company_documents.length - 6} more documents
										</div>
									)}
								</div>
							)}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

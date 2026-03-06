"use client";

import {
	Building2,
	ArrowLeft,
	Star,
	FileText,
	Briefcase,
	Calendar,
	MapPin,
	Clock,
	ImageIcon,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfileRating } from "@/hooks/useProfileRating";
import { useBuilderPaymentRating } from "@/hooks/useBuilderPaymentRating";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import PaysOnTimeBadge from "@/components/reviews/PaysOnTimeBadge";
import {
	TRADE_TYPE_LABELS,
	type TradeType,
	BUILDER_REVIEW_CATEGORIES,
	BUILDER_AUTO_CATEGORIES,
} from "@/lib/types";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils";

interface BuilderData {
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

interface PastJob {
	id: string;
	title: string;
	trade_type: string;
	status: string;
	location: string;
	updated_at: string;
}

const CATEGORY_LABELS: Record<string, string> = {
	site_readiness: BUILDER_REVIEW_CATEGORIES.site_readiness.label,
	communication: "Communication",
	payment_on_time: BUILDER_AUTO_CATEGORIES.payment_on_time.label,
};

const VALID_CATEGORIES = ["site_readiness", "communication", "payment_on_time"];

const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|gif|webp)$/i;

export default function SubcontractorBuilderProfilePage() {
	const params = useParams();
	const profileId = typeof params.profileId === "string" ? params.profileId : params.profileId?.[0] ?? "";
	const router = useRouter();
	const [loading, setLoading] = useState(true);
	const [builderData, setBuilderData] = useState<BuilderData | null>(null);
	const [reviews, setReviews] = useState<Review[]>([]);
	const [categoryAverages, setCategoryAverages] = useState<
		{ category: string; average: number; count: number }[]
	>([]);
	const [pastJobs, setPastJobs] = useState<PastJob[]>([]);
	const [expandedReview, setExpandedReview] = useState<string | null>(null);

	const profileRating = useProfileRating(profileId);
	const paymentRating = useBuilderPaymentRating(profileId || undefined);

	useEffect(() => {
		if (profileId) void fetchData();
	}, [profileId]);

	async function fetchData() {
		if (!profileId) return;
		setLoading(true);
		try {
			const { data: profileRes, error: profileErr } = await supabase.rpc(
				"get_builder_public_profile",
				{ p_builder_profile_id: profileId },
			);

			if (profileErr) throw profileErr;
			const profile = (profileRes as BuilderData[] | null)?.[0] ?? null;
			setBuilderData(profile);

			const { data: reviewsData } = await supabase
				.from("reviews")
				.select(
					`
					id, rating, overall_rating, comment, created_at, is_visible,
					job:jobs(title),
					reviewer:profiles!reviews_reviewer_id_fkey(full_name, company_name, role)
				`,
				)
				.eq("reviewee_id", profileId)
				.eq("is_visible", true)
				.order("created_at", { ascending: false });

			const reviewList = reviewsData ?? [];
			const reviewIds = reviewList.map((r: { id: string }) => r.id);
			let categoriesData: { review_id: string; category: string; rating: number }[] = [];

			if (reviewIds.length > 0) {
				const { data: cats } = await supabase
					.from("review_categories")
					.select("review_id, category, rating")
					.in("review_id", reviewIds);
				categoriesData = (cats ?? []) as { review_id: string; category: string; rating: number }[];
			}

			const reviewsWithCats: Review[] = reviewList.map((r: Record<string, unknown>) => ({
				...r,
				categories: categoriesData.filter((c) => c.review_id === r.id),
			})) as Review[];
			setReviews(reviewsWithCats);

			const catMap = new Map<string, { total: number; count: number }>();
			categoriesData.forEach((cat) => {
				if (!VALID_CATEGORIES.includes(cat.category)) return;
				const ex = catMap.get(cat.category) || { total: 0, count: 0 };
				catMap.set(cat.category, { total: ex.total + cat.rating, count: ex.count + 1 });
			});
			const avgs: { category: string; average: number; count: number }[] = [];
			catMap.forEach((v, k) =>
				avgs.push({ category: k, average: v.total / v.count, count: v.count }),
			);
			setCategoryAverages(avgs.sort((a, b) => b.average - a.average));

			const { data: jobsData } = await supabase
				.from("jobs")
				.select("id, title, trade_type, status, location, updated_at")
				.eq("builder_id", profileId)
				.eq("status", "completed")
				.order("updated_at", { ascending: false })
				.limit(20);

			setPastJobs((jobsData ?? []) as PastJob[]);
		} catch (error) {
			logger.error("Error fetching builder profile:", error);
		} finally {
			setLoading(false);
		}
	}

	function renderStars(rating: number, size: "sm" | "md" = "sm") {
		const stars = [];
		const fullStars = Math.floor(rating);
		const hasHalf = rating % 1 >= 0.5;
		const cls = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";
		for (let i = 0; i < 5; i++) {
			if (i < fullStars)
				stars.push(<Star key={i} className={cn(cls, "fill-yellow-500 text-yellow-500")} />);
			else if (i === fullStars && hasHalf)
				stars.push(
					<Star key={i} className={cn(cls, "fill-yellow-500/50 text-yellow-500")} />,
				);
			else stars.push(<Star key={i} className={cn(cls, "text-muted-foreground/30")} />);
		}
		return <div className="flex gap-0.5">{stars}</div>;
	}

	if (loading) {
		return (
			<div className="mx-auto max-w-4xl space-y-6">
				<Skeleton className="h-8 w-64" />
				<div className="grid grid-cols-2 gap-4">
					<Skeleton className="h-28" />
					<Skeleton className="h-28" />
				</div>
				<Skeleton className="h-48" />
			</div>
		);
	}

	if (!builderData) {
		return (
			<div className="mx-auto max-w-4xl space-y-6">
				<div className="py-12 text-center">
					<Building2 className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<h2 className="text-xl font-semibold">Profile not found</h2>
					<Button variant="outline" className="mt-4" onClick={() => router.back()}>
						<ArrowLeft className="mr-2 h-4 w-4" /> Go Back
					</Button>
				</div>
			</div>
		);
	}

	const companyDocuments = builderData.company_documents ?? [];
	const companyPhotos = companyDocuments.filter((url) => IMAGE_EXT_REGEX.test(url));
	const companyDocs = companyDocuments.filter((url) => !IMAGE_EXT_REGEX.test(url));

	return (
		<div className="mx-auto max-w-4xl space-y-6">
			<Button
				variant="ghost"
				size="sm"
				onClick={() => router.back()}
				className="gap-2"
			>
				<ArrowLeft className="h-4 w-4" /> Back
			</Button>

			<div className="flex items-start gap-4">
				<div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-secondary">
					<Building2 className="h-8 w-8 text-muted-foreground" />
				</div>
				<div className="min-w-0 flex-1">
					<div className="mb-1 flex flex-wrap items-center gap-3">
						<h1 className="text-2xl font-bold text-foreground">
							{builderData.company_name || builderData.full_name}
						</h1>
						{!profileRating.loading && profileId && (
							<ProfileRatingBadge
								avgRating={profileRating.avgRating}
								totalReviews={profileRating.totalReviews}
								size="md"
								profileId={profileId}
								profileName={builderData.full_name}
							/>
						)}
						{paymentRating.paysOnTime && (
							<PaysOnTimeBadge
								avgRating={paymentRating.avgRating}
								avgDaysToPay={paymentRating.avgDaysToPay}
								size="sm"
							/>
						)}
					</div>
					{builderData.company_name && (
						<p className="text-muted-foreground">{builderData.full_name}</p>
					)}
				</div>
			</div>

			<div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-yellow-500/10">
							<Star className="h-5 w-5 text-yellow-500" />
						</div>
						<div>
							<p className="text-2xl font-bold">
								{profileRating.totalReviews > 0 ? profileRating.avgRating.toFixed(1) : "—"}
							</p>
							<p className="text-xs text-muted-foreground">
								{profileRating.totalReviews > 0
									? `${profileRating.totalReviews} Reviews`
									: "No Reviews"}
							</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-500/10">
							<Briefcase className="h-5 w-5 text-green-600" />
						</div>
						<div>
							<p className="text-2xl font-bold">{pastJobs.length}</p>
							<p className="text-xs text-muted-foreground">Jobs Completed</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
							<Clock className="h-5 w-5 text-primary" />
						</div>
						<div>
							<p className="text-2xl font-bold">
								{paymentRating.avgDaysToPay != null ? `${paymentRating.avgDaysToPay}d` : "—"}
							</p>
							<p className="text-xs text-muted-foreground">Avg. Pay Speed</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/10">
							<ImageIcon className="h-5 w-5 text-blue-600" />
						</div>
						<div>
							<p className="text-2xl font-bold">{companyPhotos.length}</p>
							<p className="text-xs text-muted-foreground">Portfolio Photos</p>
						</div>
					</CardContent>
				</Card>
			</div>

			<div className="grid gap-6 lg:grid-cols-3">
				<div className="space-y-6 lg:col-span-2">
					<Card>
						<CardHeader>
							<CardTitle className="text-lg">About</CardTitle>
						</CardHeader>
						<CardContent>
							{builderData.bio ? (
								<p className="whitespace-pre-wrap text-sm leading-relaxed">
									{builderData.bio}
								</p>
							) : (
								<p className="text-sm italic text-muted-foreground">
									No company background provided yet
								</p>
							)}
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-lg">
								<ImageIcon className="h-5 w-5" /> Company Photos
							</CardTitle>
						</CardHeader>
						<CardContent>
							{companyPhotos.length > 0 ? (
								<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
									{companyPhotos.map((url, index) => (
										<a
											key={index}
											href={url}
											target="_blank"
											rel="noopener noreferrer"
											className="group aspect-square overflow-hidden rounded-lg border border-border transition-colors hover:border-primary"
										>
											<img
												src={url}
												alt={`Company photo ${index + 1}`}
												className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
												loading="lazy"
											/>
										</a>
									))}
								</div>
							) : (
								<div className="rounded-lg border border-dashed border-border py-8 text-center text-muted-foreground">
									<ImageIcon className="mx-auto mb-2 h-8 w-8 opacity-50" />
									<p className="text-sm">No company photos uploaded yet</p>
								</div>
							)}
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-lg">
								<Briefcase className="h-5 w-5" /> Completed Jobs
							</CardTitle>
						</CardHeader>
						<CardContent>
							{pastJobs.length === 0 ? (
								<p className="py-6 text-center text-sm text-muted-foreground">
									No completed jobs yet
								</p>
							) : (
								<div className="space-y-3">
									{pastJobs.map((job) => {
										const jobReview = reviews.find((r) => r.job?.title === job.title);
										return (
											<div key={job.id} className="overflow-hidden rounded-lg border">
												<div
													className={cn(
														"flex items-center justify-between p-4",
														jobReview &&
															"cursor-pointer transition-colors hover:bg-secondary/50",
													)}
													onClick={() => {
														if (jobReview)
															setExpandedReview(
																expandedReview === job.id ? null : job.id,
															);
													}}
												>
													<div className="min-w-0 flex-1">
														<p className="mb-1 truncate text-sm font-medium">
															{job.title}
														</p>
														<div className="flex items-center gap-3 text-xs text-muted-foreground">
															<span>
																{TRADE_TYPE_LABELS[job.trade_type as TradeType] ||
																	job.trade_type}
															</span>
															<span>•</span>
															<span className="flex items-center gap-1">
																<MapPin className="h-3 w-3" />
																{job.location}
															</span>
														</div>
													</div>
													{jobReview && (
														<div className="ml-3 flex shrink-0 items-center gap-1.5">
														{renderStars(
															jobReview.overall_rating ?? jobReview.rating,
														)}
														<span className="text-sm font-semibold">
															{(jobReview.overall_rating ?? jobReview.rating).toFixed(
																1,
															)}
														</span>
													</div>
													)}
												</div>

												{expandedReview === job.id && jobReview && (
													<div className="space-y-3 border-t bg-secondary/30 p-4">
														{jobReview.comment && (
															<p className="text-sm text-foreground">
																&quot;{jobReview.comment}&quot;
															</p>
														)}
														{jobReview.categories.filter((c) =>
															VALID_CATEGORIES.includes(c.category),
														).length > 0 && (
															<div className="flex flex-wrap gap-2">
																{jobReview.categories
																	.filter((c) =>
																		VALID_CATEGORIES.includes(c.category),
																	)
																	.map((cat) => (
																		<Badge
																			key={cat.category}
																			variant="outline"
																			className="text-xs"
																		>
																			{CATEGORY_LABELS[cat.category] || cat.category}:{" "}
																			{cat.rating}★
																		</Badge>
																	))}
															</div>
														)}
														<p className="flex items-center gap-1 text-xs text-muted-foreground">
															<Calendar className="h-3 w-3" />
															{format(new Date(jobReview.created_at), "dd MMM yyyy")}
														</p>
													</div>
												)}
											</div>
										);
									})}
								</div>
							)}
						</CardContent>
					</Card>
				</div>

				<div className="space-y-6">
					{categoryAverages.length > 0 && (
						<Card>
							<CardHeader>
								<CardTitle className="text-lg">Rating Breakdown</CardTitle>
							</CardHeader>
							<CardContent className="space-y-3">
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
								{!categoryAverages.some((c) => c.category === "payment_on_time") &&
									paymentRating.totalPayments > 0 &&
									paymentRating.avgRating != null && (
										<div className="border-t border-border/50 pt-2">
											<div className="flex items-center justify-between text-sm">
												<span className="text-muted-foreground">
													Payment Speed
												</span>
												<div className="flex items-center gap-1.5">
													{renderStars(paymentRating.avgRating)}
													<span className="w-8 text-right font-medium">
														{paymentRating.avgRating.toFixed(1)}
													</span>
												</div>
											</div>
										</div>
									)}
							</CardContent>
						</Card>
					)}

					{companyDocs.length > 0 && (
						<Card>
							<CardHeader>
								<CardTitle className="flex items-center gap-2 text-lg">
									<FileText className="h-5 w-5" /> Documents
								</CardTitle>
							</CardHeader>
							<CardContent>
								<div className="space-y-2">
									{companyDocs.map((url, index) => (
										<a
											key={index}
											href={url}
											target="_blank"
											rel="noopener noreferrer"
											className="flex items-center gap-2 rounded-md border border-border p-2 text-sm transition-colors hover:border-primary"
										>
											<FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
											<span className="truncate">Document {index + 1}</span>
										</a>
									))}
								</div>
							</CardContent>
						</Card>
					)}
				</div>
			</div>
		</div>
	);
}

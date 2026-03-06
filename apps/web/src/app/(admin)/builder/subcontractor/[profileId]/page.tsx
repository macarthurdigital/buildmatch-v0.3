"use client";

import {
	User,
	ArrowLeft,
	Star,
	Briefcase,
	Calendar,
	MapPin,
	Clock,
	ImageIcon,
	Building2,
	Globe,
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
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import {
	TRADE_TYPE_LABELS,
	type TradeType,
	SUBCONTRACTOR_REVIEW_CATEGORIES,
} from "@/lib/types";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils";

interface ProfileDisplay {
	full_name: string;
	company_name: string | null;
}

interface SubProfileData {
	bio: string | null;
	trades: string[];
	years_experience: number | null;
	hourly_rate: number | null;
	portfolio_images: string[];
	service_areas: string[];
	website: string | null;
}

interface PastJob {
	id: string;
	title: string;
	trade_type: string;
	status: string;
	location: string;
	updated_at: string;
	review?: {
		id: string;
		rating: number;
		overall_rating: number | null;
		comment: string | null;
		created_at: string;
		categories: { category: string; rating: number }[];
	};
}

const CATEGORY_LABELS: Record<string, string> = {
	job_quality: SUBCONTRACTOR_REVIEW_CATEGORIES.job_quality.label,
	cleanliness: SUBCONTRACTOR_REVIEW_CATEGORIES.cleanliness.label,
	reliability_timeliness: SUBCONTRACTOR_REVIEW_CATEGORIES.reliability_timeliness.label,
	communication: SUBCONTRACTOR_REVIEW_CATEGORIES.communication.label,
};

export default function BuilderSubcontractorProfilePage() {
	const params = useParams();
	const profileId =
		typeof params.profileId === "string"
			? params.profileId
			: params.profileId?.[0] ?? "";
	const router = useRouter();
	const [loading, setLoading] = useState(true);
	const [profileDisplay, setProfileDisplay] = useState<ProfileDisplay | null>(null);
	const [subData, setSubData] = useState<SubProfileData | null>(null);
	const [pastJobs, setPastJobs] = useState<PastJob[]>([]);
	const [expandedReview, setExpandedReview] = useState<string | null>(null);

	const profileRating = useProfileRating(profileId);

	useEffect(() => {
		if (profileId) void fetchData();
	}, [profileId]);

	async function fetchData() {
		if (!profileId) return;
		setLoading(true);
		try {
			const [profileRes, subRes] = await Promise.all([
				supabase
					.from("profiles_public")
					.select("full_name, company_name")
					.eq("id", profileId)
					.maybeSingle(),
				supabase
					.from("subcontractor_profiles_public")
					.select(
						"bio, trades, years_experience, hourly_rate, portfolio_images, service_areas, website",
					)
					.eq("profile_id", profileId)
					.maybeSingle(),
			]);

			if (profileRes.data) {
				setProfileDisplay({
					full_name: profileRes.data.full_name ?? "Subcontractor",
					company_name: profileRes.data.company_name ?? null,
				});
			} else {
				setProfileDisplay({ full_name: "Subcontractor", company_name: null });
			}

			if (!subRes.data) {
				setSubData(null);
				setPastJobs([]);
				setLoading(false);
				return;
			}

			const rawTrades = (subRes.data.trades ?? []) as string[];
			const validTrades = rawTrades.filter(
				(t) => t !== "hvac" && Object.keys(TRADE_TYPE_LABELS).includes(t),
			);

			setSubData({
				bio: subRes.data.bio ?? null,
				trades: validTrades,
				years_experience: subRes.data.years_experience ?? null,
				hourly_rate: subRes.data.hourly_rate ?? null,
				portfolio_images: subRes.data.portfolio_images ?? [],
				service_areas: subRes.data.service_areas ?? [],
				website: subRes.data.website ?? null,
			});

			const { data: bidsData } = await supabase
				.from("bids")
				.select(
					"job_id, job:jobs(id, title, trade_type, status, location, updated_at)",
				)
				.eq("subcontractor_id", profileId)
				.eq("status", "accepted");

			const jobsList: PastJob[] = [];
			if (bidsData) {
				for (const row of bidsData) {
					const job = (row as { job: unknown }).job as
						| {
								id: string;
								title: string;
								trade_type: string;
								status: string;
								location: string;
								updated_at: string;
						  }
						| null;
					if (!job) continue;
					jobsList.push({
						id: job.id,
						title: job.title,
						trade_type: job.trade_type,
						status: job.status,
						location: job.location,
						updated_at: job.updated_at,
					});
				}
			}

			if (jobsList.length > 0) {
				const jobIds = jobsList.map((j) => j.id);
				const { data: reviewsData } = await supabase
					.from("reviews")
					.select("id, job_id, rating, overall_rating, comment, created_at, is_visible")
					.eq("reviewee_id", profileId)
					.eq("is_visible", true)
					.in("job_id", jobIds);

				const reviewList = reviewsData ?? [];
				const reviewIds = reviewList.map((r: { id: string }) => r.id);
				let categoriesData: { review_id: string; category: string; rating: number }[] = [];

				if (reviewIds.length > 0) {
					const { data: cats } = await supabase
						.from("review_categories")
						.select("review_id, category, rating")
						.in("review_id", reviewIds);
					categoriesData = (cats ?? []) as {
						review_id: string;
						category: string;
						rating: number;
					}[];
				}

				const categoriesByReviewId = new Map<string, { category: string; rating: number }[]>();
				categoriesData.forEach((c) => {
					const arr = categoriesByReviewId.get(c.review_id) ?? [];
					arr.push({ category: c.category, rating: c.rating });
					categoriesByReviewId.set(c.review_id, arr);
				});

				reviewList.forEach((rev: Record<string, unknown>) => {
					const job = jobsList.find((j) => j.id === rev.job_id);
					if (!job) return;
					job.review = {
						id: rev.id as string,
						rating: rev.rating as number,
						overall_rating: (rev.overall_rating as number | null) ?? null,
						comment: (rev.comment as string | null) ?? null,
						created_at: rev.created_at as string,
						categories: categoriesByReviewId.get(rev.id as string) ?? [],
					};
				});
			}

			jobsList.sort((a, b) => {
				if (a.status === "completed" && b.status !== "completed") return -1;
				if (a.status !== "completed" && b.status === "completed") return 1;
				return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
			});

			setPastJobs(jobsList);
		} catch (error) {
			logger.error("Error fetching subcontractor profile:", error);
		} finally {
			setLoading(false);
		}
	}

	function renderStars(rating: number) {
		const stars = [];
		const fullStars = Math.floor(rating);
		const hasHalf = rating % 1 >= 0.5;
		for (let i = 0; i < 5; i++) {
			if (i < fullStars)
				stars.push(
					<Star key={i} className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />,
				);
			else if (i === fullStars && hasHalf)
				stars.push(
					<Star key={i} className="h-3.5 w-3.5 fill-yellow-500/50 text-yellow-500" />,
				);
			else
				stars.push(
					<Star key={i} className="h-3.5 w-3.5 text-muted-foreground/30" />,
				);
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
				<Skeleton className="h-64" />
			</div>
		);
	}

	if (!subData) {
		return (
			<div className="mx-auto max-w-4xl space-y-6">
				<div className="py-12 text-center">
					<User className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<h2 className="text-xl font-semibold">Profile not found</h2>
					<Button variant="outline" className="mt-4" onClick={() => router.back()}>
						<ArrowLeft className="mr-2 h-4 w-4" /> Go Back
					</Button>
				</div>
			</div>
		);
	}

	const displayName = profileDisplay?.full_name ?? "Subcontractor";
	const completedCount = pastJobs.filter((j) => j.status === "completed").length;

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
					<User className="h-8 w-8 text-muted-foreground" />
				</div>
				<div className="min-w-0 flex-1">
					<div className="mb-1 flex flex-wrap items-center gap-3">
						<h1 className="text-2xl font-bold text-foreground">{displayName}</h1>
						{!profileRating.loading && profileId && (
							<ProfileRatingBadge
								avgRating={profileRating.avgRating}
								totalReviews={profileRating.totalReviews}
								size="md"
								profileId={profileId}
								profileName={displayName}
							/>
						)}
					</div>
					{profileDisplay?.company_name && (
							<p className="flex items-center gap-1.5 text-muted-foreground">
								<Building2 className="h-4 w-4" /> {profileDisplay.company_name}
							</p>
						)}
				</div>
			</div>

			<div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
							<Clock className="h-5 w-5 text-primary" />
						</div>
						<div>
							<p className="text-2xl font-bold">
								{subData.years_experience ?? "—"}
							</p>
							<p className="text-xs text-muted-foreground">Years Exp.</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-yellow-500/10">
							<Star className="h-5 w-5 text-yellow-500" />
						</div>
						<div>
							<p className="text-2xl font-bold">
								{profileRating.totalReviews > 0
									? profileRating.avgRating.toFixed(1)
									: "—"}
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
							<p className="text-2xl font-bold">{completedCount}</p>
							<p className="text-xs text-muted-foreground">Jobs Done</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/10">
							<MapPin className="h-5 w-5 text-blue-600" />
						</div>
						<div>
							<p className="text-2xl font-bold">
								{subData.service_areas.length || "—"}
							</p>
							<p className="text-xs text-muted-foreground">Service Areas</p>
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
							{subData.bio ? (
								<p className="whitespace-pre-wrap text-sm leading-relaxed">
									{subData.bio}
								</p>
							) : (
								<p className="text-sm italic text-muted-foreground">
									No bio provided yet
								</p>
							)}
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-lg">
								<ImageIcon className="h-5 w-5" /> Highlighted Work
							</CardTitle>
						</CardHeader>
						<CardContent>
							{subData.portfolio_images.length > 0 ? (
								<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
									{subData.portfolio_images.map((url, index) => (
										<a
											key={index}
											href={url}
											target="_blank"
											rel="noopener noreferrer"
											className="group aspect-square overflow-hidden rounded-lg border border-border transition-colors hover:border-primary"
										>
											<img
												src={url}
												alt={`Portfolio ${index + 1}`}
												className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
												loading="lazy"
											/>
										</a>
									))}
								</div>
							) : (
								<div className="rounded-lg border border-dashed border-border py-8 text-center text-muted-foreground">
									<ImageIcon className="mx-auto mb-2 h-8 w-8 opacity-50" />
									<p className="text-sm">No portfolio images uploaded yet</p>
								</div>
							)}
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-lg">
								<Briefcase className="h-5 w-5" /> Past Jobs
							</CardTitle>
						</CardHeader>
						<CardContent>
							{pastJobs.length === 0 ? (
								<p className="py-6 text-center text-sm text-muted-foreground">
									No completed jobs yet
								</p>
							) : (
								<div className="space-y-3">
									{pastJobs.map((job) => (
										<div key={job.id} className="overflow-hidden rounded-lg border">
											<div
												className={cn(
													"flex items-center justify-between p-4",
													job.review &&
														"cursor-pointer transition-colors hover:bg-secondary/50",
												)}
												onClick={() => {
													if (job.review)
														setExpandedReview(
															expandedReview === job.id ? null : job.id,
														);
												}}
											>
												<div className="min-w-0 flex-1">
													<div className="mb-1 flex flex-wrap items-center gap-2">
														<p className="truncate text-sm font-medium">
															{job.title}
														</p>
														<Badge
															variant={
																job.status === "completed"
																	? "default"
																	: "secondary"
															}
															className="shrink-0 text-xs"
														>
															{job.status === "completed"
																? "Completed"
																: job.status === "in_progress"
																	? "In Progress"
																	: job.status}
														</Badge>
													</div>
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
												<div className="ml-3 flex shrink-0 items-center gap-2">
													{job.review ? (
														<>
															{renderStars(
																job.review.overall_rating ?? job.review.rating,
															)}
															<span className="text-sm font-semibold">
																{(
																	job.review.overall_rating ?? job.review.rating
																).toFixed(1)}
															</span>
														</>
													) : job.status === "completed" ? (
														<span className="text-xs text-muted-foreground">
															No review
														</span>
													) : null}
												</div>
											</div>

											{expandedReview === job.id && job.review && (
												<div className="space-y-3 border-t bg-secondary/30 p-4">
													{job.review.comment && (
														<p className="text-sm text-foreground">
															&quot;{job.review.comment}&quot;
														</p>
													)}
													{job.review.categories.length > 0 && (
														<div className="flex flex-wrap gap-2">
															{job.review.categories.map((cat) => (
																<Badge
																	key={cat.category}
																	variant="outline"
																	className="text-xs"
																>
																	{CATEGORY_LABELS[cat.category] ||
																		cat.category}: {cat.rating}★
																</Badge>
															))}
														</div>
													)}
													<p className="flex items-center gap-1 text-xs text-muted-foreground">
														<Calendar className="h-3 w-3" />
														{format(
															new Date(job.review.created_at),
															"dd MMM yyyy",
														)}
													</p>
												</div>
											)}
										</div>
									))}
								</div>
							)}
						</CardContent>
					</Card>
				</div>

				<div className="space-y-6">
					<Card>
						<CardHeader>
							<CardTitle className="text-lg">Trades</CardTitle>
						</CardHeader>
						<CardContent>
							{subData.trades.length > 0 ? (
								<div className="flex flex-wrap gap-2">
									{subData.trades.map((trade) => (
										<Badge key={trade} variant="secondary">
											{TRADE_TYPE_LABELS[trade as TradeType] || trade}
										</Badge>
									))}
								</div>
							) : (
								<p className="text-sm text-muted-foreground">No trades listed</p>
							)}
						</CardContent>
					</Card>

					{subData.service_areas.length > 0 && (
						<Card>
							<CardHeader>
								<CardTitle className="flex items-center gap-2 text-lg">
									<MapPin className="h-5 w-5" /> Service Areas
								</CardTitle>
							</CardHeader>
							<CardContent>
								<div className="flex flex-wrap gap-2">
									{subData.service_areas.map((area) => (
										<Badge key={area} variant="outline">
											{area}
										</Badge>
									))}
								</div>
							</CardContent>
						</Card>
					)}

					<Card>
						<CardHeader>
							<CardTitle className="text-lg">Details</CardTitle>
						</CardHeader>
						<CardContent className="space-y-3 text-sm">
							{subData.hourly_rate != null && subData.hourly_rate > 0 && (
								<div className="flex justify-between">
									<span className="text-muted-foreground">Hourly Rate</span>
									<span className="font-medium">
										${subData.hourly_rate}/hr
									</span>
								</div>
							)}
							{subData.website && (
								<div className="flex items-center justify-between">
									<span className="text-muted-foreground">Website</span>
									<a
										href={
											subData.website.startsWith("http")
												? subData.website
												: `https://${subData.website}`
										}
										target="_blank"
										rel="noopener noreferrer"
										className="flex items-center gap-1 text-xs text-primary hover:underline"
									>
										<Globe className="h-3 w-3" /> Visit
									</a>
								</div>
							)}
							{!subData.hourly_rate &&
								!subData.website && (
									<p className="text-muted-foreground">No details provided</p>
								)}
						</CardContent>
					</Card>
				</div>
			</div>
		</div>
	);
}

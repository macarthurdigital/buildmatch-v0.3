"use client";
import { format } from "date-fns";
import {
	ArrowLeft,
	Briefcase,
	Building2,
	Calendar,
	Clock,
	FolderOpen,
	Globe,
	Image as ImageIcon,
	MapPin,
	Star,
	User,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfileRating } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SubcontractorData {
	full_name: string;
	company_name: string | null;
	bio: string | null;
	trades: TradeType[];
	years_experience: number | null;
	hourly_rate: number | null;
	portfolio_images: string[];
	service_areas: string[];
	license_number: string | null;
	website: string | null;
}

interface PortfolioProject {
	id: string;
	title: string;
	description: string | null;
	images: string[];
	display_order: number;
}

interface PastJob {
	id: string;
	title: string;
	trade_type: string;
	status: string;
	location: string;
	completed_at: string | null;
	updated_at: string;
	review?: {
		id: string;
		rating: number;
		overall_rating: number | null;
		comment: string | null;
		created_at: string;
		is_visible: boolean;
		categories: { category: string; rating: number }[];
	} | null;
}

const CATEGORY_LABELS: Record<string, string> = {
	job_quality: "Job Quality",
	cleanliness: "Cleanliness",
	reliability_timeliness: "Reliability & Timeliness",
	communication: "Communication",
};

export default function SubcontractorPublicProfilePage() {
	const params = useParams();
	const profileId =
		typeof params?.profileId === "string" ? params.profileId : undefined;
	const router = useRouter();
	const [loading, setLoading] = useState(true);
	const [subData, setSubData] = useState<SubcontractorData | null>(null);
	const [pastJobs, setPastJobs] = useState<PastJob[]>([]);
	const [expandedReview, setExpandedReview] = useState<string | null>(null);
	const [portfolioProjects, setPortfolioProjects] = useState<
		PortfolioProject[]
	>([]);
	const [expandedPortfolio, setExpandedPortfolio] = useState<string | null>(
		null,
	);
	const profileRating = useProfileRating(profileId ?? null);

	useEffect(() => {
		if (profileId) fetchData();
	}, [profileId]);

	const fetchData = async () => {
		if (!profileId) return;
		setLoading(true);
		try {
			const [profileResult, subProfileResult] = await Promise.all([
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

			if (profileResult.error) throw profileResult.error;
			if (subProfileResult.error) throw subProfileResult.error;

			const validTrades = (subProfileResult.data?.trades || []).filter(
				(t: string) =>
					t !== "hvac" && Object.keys(TRADE_TYPE_LABELS).includes(t),
			) as TradeType[];

			setSubData({
				full_name: profileResult.data?.full_name || "Unknown",
				company_name: profileResult.data?.company_name || null,
				bio: subProfileResult.data?.bio || null,
				trades: validTrades,
				years_experience: subProfileResult.data?.years_experience || null,
				hourly_rate: subProfileResult.data?.hourly_rate || null,
				portfolio_images: subProfileResult.data?.portfolio_images || [],
				service_areas: subProfileResult.data?.service_areas || [],
				license_number: null,
				website: subProfileResult.data?.website || null,
			});

			const { data: bidsData } = await supabase
				.from("bids")
				.select(
					"job_id, job:jobs(id, title, trade_type, status, location, updated_at)",
				)
				.eq("subcontractor_id", profileId)
				.eq("status", "accepted");

			const completedJobs: PastJob[] = [];
			if (bidsData) {
				for (const bid of bidsData) {
					const job = (bid as { job: PastJob }).job;
					if (!job) continue;
					completedJobs.push({
						id: job.id,
						title: job.title,
						trade_type: job.trade_type,
						status: job.status,
						location: job.location,
						completed_at: job.status === "completed" ? job.updated_at : null,
						updated_at: job.updated_at,
						review: null,
					});
				}
			}

			if (completedJobs.length > 0) {
				const jobIds = completedJobs.map((j) => j.id);
				const { data: reviewsData } = await supabase
					.from("reviews")
					.select(
						"id, job_id, rating, overall_rating, comment, created_at, is_visible",
					)
					.eq("reviewee_id", profileId)
					.eq("is_visible", true)
					.in("job_id", jobIds);

				const reviewIds = (reviewsData || []).map((r) => r.id);
				const categoriesMap = new Map<
					string,
					{ category: string; rating: number }[]
				>();
				if (reviewIds.length > 0) {
					const { data: cats } = await supabase
						.from("review_categories")
						.select("review_id, category, rating")
						.in("review_id", reviewIds);
					(cats || []).forEach(
						(c: { review_id: string; category: string; rating: number }) => {
							const arr = categoriesMap.get(c.review_id) || [];
							arr.push({ category: c.category, rating: c.rating });
							categoriesMap.set(c.review_id, arr);
						},
					);
				}

				(reviewsData || []).forEach(
					(
						review: PastJob["review"] & {
							id: string;
							job_id: string;
						},
					) => {
						const job = completedJobs.find((j) => j.id === review.job_id);
						if (job && review) {
							job.review = {
								...review,
								categories: categoriesMap.get(review.id) || [],
							};
						}
					},
				);
			}

			completedJobs.sort((a, b) => {
				if (a.status === "completed" && b.status !== "completed") return -1;
				if (a.status !== "completed" && b.status === "completed") return 1;
				return (
					new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
				);
			});

			setPastJobs(completedJobs);

			const { data: portfolioData } = await supabase
				.from("portfolio_projects")
				.select("id, title, description, images, display_order")
				.eq("profile_id", profileId)
				.order("display_order", { ascending: true });
			setPortfolioProjects((portfolioData || []) as PortfolioProject[]);
		} catch (error) {
			logger.error("Error fetching subcontractor profile:", error);
		} finally {
			setLoading(false);
		}
	};

	const renderStars = (rating: number) => {
		const stars = [];
		const fullStars = Math.floor(rating);
		const hasHalf = rating % 1 >= 0.5;
		for (let i = 0; i < 5; i++) {
			if (i < fullStars) {
				stars.push(
					<Star
						key={i}
						className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500"
					/>,
				);
			} else if (i === fullStars && hasHalf) {
				stars.push(
					<Star
						key={i}
						className="h-3.5 w-3.5 fill-yellow-500/50 text-yellow-500"
					/>,
				);
			} else {
				stars.push(
					<Star key={i} className="h-3.5 w-3.5 text-muted-foreground/30" />,
				);
			}
		}
		return <div className="flex gap-0.5">{stars}</div>;
	};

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
			<div className="py-12 text-center">
				<User className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
				<h2 className="font-semibold text-xl">Profile not found</h2>
				<Button
					variant="outline"
					className="mt-4"
					onClick={() => router.back()}
				>
					<ArrowLeft className="mr-2 h-4 w-4" /> Go Back
				</Button>
			</div>
		);
	}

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
						<h1 className="font-bold text-2xl text-foreground">
							{subData.full_name}
						</h1>
						{!profileRating.loading && profileId && (
							<ProfileRatingBadge
								avgRating={profileRating.avgRating}
								totalReviews={profileRating.totalReviews}
								size="md"
								profileId={profileId}
								profileName={subData.full_name}
							/>
						)}
					</div>
					{subData.company_name && (
						<p className="flex items-center gap-1.5 text-muted-foreground">
							<Building2 className="h-4 w-4" /> {subData.company_name}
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
							<p className="font-bold text-2xl">
								{subData.years_experience ?? "—"}
							</p>
							<p className="text-muted-foreground text-xs">Years Exp.</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-yellow-500/10">
							<Star className="h-5 w-5 text-yellow-500" />
						</div>
						<div>
							<p className="font-bold text-2xl">
								{profileRating.totalReviews > 0
									? profileRating.avgRating.toFixed(1)
									: "—"}
							</p>
							<p className="text-muted-foreground text-xs">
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
							<p className="font-bold text-2xl">
								{pastJobs.filter((j) => j.status === "completed").length}
							</p>
							<p className="text-muted-foreground text-xs">Jobs Done</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-center gap-3 p-4">
						<div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/10">
							<MapPin className="h-5 w-5 text-blue-600" />
						</div>
						<div>
							<p className="font-bold text-2xl">
								{subData.service_areas.length || "—"}
							</p>
							<p className="text-muted-foreground text-xs">Service Areas</p>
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
								<p className="text-muted-foreground text-sm italic">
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
								<div className="rounded-lg border border-border border-dashed py-8 text-center text-muted-foreground">
									<ImageIcon className="mx-auto mb-2 h-8 w-8 opacity-50" />
									<p className="text-sm">No portfolio images uploaded yet</p>
								</div>
							)}
						</CardContent>
					</Card>

					{portfolioProjects.length > 0 && (
						<Card>
							<CardHeader>
								<CardTitle className="flex items-center gap-2 text-lg">
									<FolderOpen className="h-5 w-5" /> Past Projects
								</CardTitle>
							</CardHeader>
							<CardContent>
								<div className="space-y-4">
									{portfolioProjects.map((project) => (
										<div
											key={project.id}
											className="overflow-hidden rounded-lg border"
										>
											<div
												className="cursor-pointer p-4 transition-colors hover:bg-secondary/50"
												onClick={() =>
													setExpandedPortfolio(
														expandedPortfolio === project.id
															? null
															: project.id,
													)
												}
											>
												<div className="flex items-center justify-between">
													<h4 className="font-medium text-sm">
														{project.title}
													</h4>
													<Badge variant="outline" className="shrink-0 text-xs">
														{project.images.length} photo
														{project.images.length !== 1 ? "s" : ""}
													</Badge>
												</div>
												{project.description &&
													expandedPortfolio !== project.id && (
														<p className="mt-1 line-clamp-1 text-muted-foreground text-xs">
															{project.description}
														</p>
													)}
											</div>
											{expandedPortfolio === project.id && (
												<div className="space-y-3 border-t bg-secondary/30 p-4">
													{project.description && (
														<p className="whitespace-pre-wrap text-foreground text-sm">
															{project.description}
														</p>
													)}
													{project.images.length > 0 && (
														<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
															{project.images.map((url, i) => (
																<a
																	key={i}
																	href={url}
																	target="_blank"
																	rel="noopener noreferrer"
																	className="group aspect-square overflow-hidden rounded-lg border border-border transition-colors hover:border-primary"
																>
																	<img
																		src={url}
																		alt={`${project.title} ${i + 1}`}
																		className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
																		loading="lazy"
																	/>
																</a>
															))}
														</div>
													)}
												</div>
											)}
										</div>
									))}
								</div>
							</CardContent>
						</Card>
					)}

					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-lg">
								<Briefcase className="h-5 w-5" /> Past Jobs
							</CardTitle>
						</CardHeader>
						<CardContent>
							{pastJobs.length === 0 ? (
								<p className="py-6 text-center text-muted-foreground text-sm">
									No completed jobs yet
								</p>
							) : (
								<div className="space-y-3">
									{pastJobs.map((job) => (
										<div
											key={job.id}
											className="overflow-hidden rounded-lg border"
										>
											<div
												className={cn(
													"flex items-center justify-between p-4",
													job.review &&
														"cursor-pointer transition-colors hover:bg-secondary/50",
												)}
												onClick={() => {
													if (job.review) {
														setExpandedReview(
															expandedReview === job.id ? null : job.id,
														);
													}
												}}
											>
												<div className="min-w-0 flex-1">
													<div className="mb-1 flex items-center gap-2">
														<p className="truncate font-medium text-sm">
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
													<div className="flex items-center gap-3 text-muted-foreground text-xs">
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
														<div className="flex items-center gap-1.5">
															{renderStars(
																job.review.overall_rating || job.review.rating,
															)}
															<span className="font-semibold text-sm">
																{(
																	job.review.overall_rating || job.review.rating
																).toFixed(1)}
															</span>
														</div>
													) : job.status === "completed" ? (
														<span className="text-muted-foreground text-xs">
															No review
														</span>
													) : null}
												</div>
											</div>

											{expandedReview === job.id && job.review && (
												<div className="space-y-3 border-t bg-secondary/30 p-4">
													{job.review.comment && (
														<p className="text-foreground text-sm">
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
																		cat.category}
																	: {cat.rating}★
																</Badge>
															))}
														</div>
													)}
													<p className="flex items-center gap-1 text-muted-foreground text-xs">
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
											{TRADE_TYPE_LABELS[trade] || trade}
										</Badge>
									))}
								</div>
							) : (
								<p className="text-muted-foreground text-sm">
									No trades listed
								</p>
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
							{subData.license_number && (
								<div className="flex justify-between">
									<span className="text-muted-foreground">License</span>
									<span className="font-medium">{subData.license_number}</span>
								</div>
							)}
							{subData.hourly_rate && (
								<div className="flex justify-between">
									<span className="text-muted-foreground">Hourly Rate</span>
									<span className="font-medium">${subData.hourly_rate}/hr</span>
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
										className="flex items-center gap-1 text-primary text-xs hover:underline"
									>
										<Globe className="h-3 w-3" /> Visit
									</a>
								</div>
							)}
						</CardContent>
					</Card>
				</div>
			</div>
		</div>
	);
}

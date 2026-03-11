"use client";
import { Briefcase, Clock, Image as ImageIcon, Star, User } from "lucide-react";
import { useEffect, useState } from "react";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfileRating } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

// 'limited' = pre-site-visit (no company name, email, phone)
// 'partial' = site visit confirmed (show company, email)
// 'full' = bid accepted / preferred contact (show everything)
type ContactAccessLevel = "limited" | "partial" | "full";

interface SubcontractorProfileDialogProps {
	profileId: string | null;
	profileName?: string;
	companyName?: string | null;
	trigger?: React.ReactNode;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	accessLevel?: ContactAccessLevel;
}

interface SubcontractorData {
	full_name: string;
	company_name: string | null;
	bio: string | null;
	trades: TradeType[];
	years_experience: number | null;
	hourly_rate: number | null;
	portfolio_images: string[];
}

export default function SubcontractorProfileDialog({
	profileId,
	profileName,
	companyName,
	trigger,
	open: controlledOpen,
	onOpenChange: controlledOnOpenChange,
	accessLevel = "full",
}: SubcontractorProfileDialogProps) {
	const [internalOpen, setInternalOpen] = useState(false);
	const [loading, setLoading] = useState(true);
	const [subData, setSubData] = useState<SubcontractorData | null>(null);

	// Support both controlled and uncontrolled modes
	const isControlled = controlledOpen !== undefined;
	const open = isControlled ? controlledOpen : internalOpen;
	const setOpen = isControlled
		? controlledOnOpenChange || (() => {})
		: setInternalOpen;

	const profileRating = useProfileRating(profileId || "");

	useEffect(() => {
		if (open && profileId) {
			fetchSubcontractorData();
		}
	}, [open, profileId]);

	const fetchSubcontractorData = async () => {
		if (!profileId) return;
		setLoading(true);
		try {
			// Fetch both profile and subcontractor data
			const [profileResult, subProfileResult] = await Promise.all([
				supabase
					.from("profiles_public")
					.select("full_name, company_name")
					.eq("id", profileId)
					.maybeSingle(),
				supabase
					.from("subcontractor_profiles_public")
					.select(
						"bio, trades, years_experience, hourly_rate, portfolio_images",
					)
					.eq("profile_id", profileId)
					.maybeSingle(),
			]);

			if (profileResult.error) throw profileResult.error;
			if (subProfileResult.error) throw subProfileResult.error;

			if (subProfileResult.data || profileResult.data) {
				// Filter out any trades that are no longer valid
				const validTrades = (subProfileResult.data?.trades || []).filter(
					(t: string) =>
						t !== "hvac" && Object.keys(TRADE_TYPE_LABELS).includes(t),
				) as TradeType[];

				setSubData({
					full_name: profileResult.data?.full_name || profileName || "Unknown",
					company_name: profileResult.data?.company_name || companyName || null,
					bio: subProfileResult.data?.bio || null,
					trades: validTrades,
					years_experience: subProfileResult.data?.years_experience || null,
					hourly_rate: subProfileResult.data?.hourly_rate || null,
					portfolio_images: subProfileResult.data?.portfolio_images || [],
				});
			} else {
				setSubData(null);
			}
		} catch (error) {
			console.error("Error fetching subcontractor data:", error);
		} finally {
			setLoading(false);
		}
	};

	const displayName = subData?.full_name || profileName || "Subcontractor";
	const displayCompany =
		accessLevel !== "limited" ? subData?.company_name || companyName : null;

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			{trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
			<DialogContent className="max-h-[85vh] max-w-2xl">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-3">
						<div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
							<User className="h-6 w-6 text-muted-foreground" />
						</div>
						<div>
							<div className="flex items-center gap-2">
								<span>{displayName}</span>
								{!profileRating.loading && profileId && (
									<ProfileRatingBadge
										avgRating={profileRating.avgRating}
										totalReviews={profileRating.totalReviews}
										size="sm"
										profileId={profileId}
										profileName={displayName}
									/>
								)}
							</div>
							{displayCompany && (
								<p className="font-normal text-muted-foreground text-sm">
									{displayCompany}
								</p>
							)}
						</div>
					</DialogTitle>
				</DialogHeader>

				<ScrollArea className="max-h-[65vh] pr-4">
					{loading ? (
						<div className="space-y-4">
							<Skeleton className="h-24 w-full" />
							<Skeleton className="h-16 w-full" />
							<Skeleton className="h-32 w-full" />
						</div>
					) : (
						<div className="space-y-6">
							{/* Quick Stats - Always show the card layout */}
							<div className="grid grid-cols-2 gap-4">
								<Card>
									<CardContent className="flex items-center gap-3 p-4">
										<div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
											<Clock className="h-5 w-5 text-primary" />
										</div>
										<div>
											<p className="font-bold text-2xl">
												{subData?.years_experience ?? "—"}
											</p>
											<p className="text-muted-foreground text-sm">
												Years Experience
											</p>
										</div>
									</CardContent>
								</Card>
								<Card>
									<CardContent className="flex items-center gap-3 p-4">
										<div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/10">
											<Star className="h-5 w-5 text-accent" />
										</div>
										<div>
											<p className="font-bold text-2xl">
												{profileRating.totalReviews > 0
													? profileRating.avgRating.toFixed(1)
													: "—"}
											</p>
											<p className="text-muted-foreground text-sm">
												{profileRating.totalReviews > 0
													? `${profileRating.totalReviews} Review${profileRating.totalReviews !== 1 ? "s" : ""}`
													: "No Reviews Yet"}
											</p>
										</div>
									</CardContent>
								</Card>
							</div>

							{/* Trades */}
							<div>
								<h4 className="mb-2 font-medium text-muted-foreground text-sm">
									Trades
								</h4>
								{subData?.trades && subData.trades.length > 0 ? (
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
							</div>

							{/* Bio */}
							<div>
								<h4 className="mb-2 font-medium text-muted-foreground text-sm">
									About
								</h4>
								{subData?.bio ? (
									<p className="text-sm leading-relaxed">{subData.bio}</p>
								) : (
									<p className="text-muted-foreground text-sm italic">
										No bio provided yet
									</p>
								)}
							</div>

							{/* Portfolio / Highlighted Work */}
							<div>
								<h4 className="mb-2 flex items-center gap-2 font-medium text-muted-foreground text-sm">
									<ImageIcon className="h-4 w-4" />
									Highlighted Work
								</h4>
								{subData?.portfolio_images &&
								subData.portfolio_images.length > 0 ? (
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
												/>
											</a>
										))}
									</div>
								) : (
									<div className="rounded-lg border border-border border-dashed py-6 text-center text-muted-foreground">
										<ImageIcon className="mx-auto mb-2 h-8 w-8 opacity-50" />
										<p className="text-sm">No portfolio images uploaded yet</p>
									</div>
								)}
							</div>
						</div>
					)}
				</ScrollArea>
			</DialogContent>
		</Dialog>
	);
}

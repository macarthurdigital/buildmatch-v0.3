"use client";

import {
	Briefcase,
	Check,
	Crown,
	MessageSquare,
	Send,
	Star,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useStartConversation } from "@/hooks/useChat";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

interface PremiumSubcontractor {
	profile_id: string;
	full_name: string;
	company_name: string | null;
	years_experience: number | null;
	avg_rating: number;
	total_reviews: number;
}

interface PremiumRecommendationsProps {
	tradeType: TradeType;
	jobId: string;
	onClose?: () => void;
}

export default function PremiumRecommendations({
	tradeType,
	jobId,
	onClose,
}: PremiumRecommendationsProps) {
	const [recommendations, setRecommendations] = useState<
		PremiumSubcontractor[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [invitedIds, setInvitedIds] = useState<Set<string>>(new Set());
	const [invitingId, setInvitingId] = useState<string | null>(null);
	const { startConversation } = useStartConversation();
	const router = useRouter();

	useEffect(() => {
		const fetchRecommendations = async () => {
			try {
				const { data, error } = await supabase.rpc(
					"get_premium_subcontractors_by_trade",
					{
						trade: tradeType,
						limit_count: 5,
					},
				);

				if (error) throw error;
				setRecommendations(data || []);
			} catch (error) {
				logger.error("Error fetching premium recommendations:", error);
			} finally {
				setLoading(false);
			}
		};

		fetchRecommendations();
	}, [tradeType]);

	const handleContact = async (profileId: string) => {
		const conversationId = await startConversation(profileId, jobId);
		if (conversationId) {
			router.push(`/builder/messages?conversation=${conversationId}`);
		}
	};

	const handleInvite = async (profileId: string) => {
		try {
			setInvitingId(profileId);

			// Insert job invite
			const { error } = await supabase.from("job_invites").insert({
				job_id: jobId,
				subcontractor_id: profileId,
			});

			if (error) {
				if (error.code === "23505") {
					toast.info("Already invited");
					setInvitedIds((prev) => new Set(prev).add(profileId));
					return;
				}
				throw error;
			}

			setInvitedIds((prev) => new Set(prev).add(profileId));
			toast.success("Invitation sent!");

			// Send notification
			const userId = await getUserIdFromProfileId(profileId);
			if (userId) {
				await createNotification({
					userId,
					type: "private_job_invite",
					title: "🔒 Job Invitation!",
					message: `You've been invited to bid on a job matching your trade.`,
					link: `/subcontractor/jobs/${jobId}`,
					jobId,
				});
			}
		} catch (error) {
			logger.error("Error sending invitation:", error);
			toast.error("Failed to send invitation");
		} finally {
			setInvitingId(null);
		}
	};

	if (loading) {
		return (
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Crown className="h-5 w-5 text-accent" />
						Recommended Premium Subcontractors
					</CardTitle>
				</CardHeader>
				<CardContent className="space-y-4">
					{[1, 2, 3].map((i) => (
						<div key={i} className="flex items-center gap-4">
							<Skeleton className="h-12 w-12 rounded-full" />
							<div className="flex-1">
								<Skeleton className="mb-2 h-4 w-32" />
								<Skeleton className="h-3 w-24" />
							</div>
							<Skeleton className="h-9 w-24" />
						</div>
					))}
				</CardContent>
			</Card>
		);
	}

	if (recommendations.length === 0) {
		return null;
	}

	const tradeName = TRADE_TYPE_LABELS[tradeType] || tradeType;

	return (
		<Card className="border-accent/30 bg-gradient-to-br from-accent/5 to-primary/5">
			<CardHeader>
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-accent">
							<Crown className="h-5 w-5 text-accent-foreground" />
						</div>
						<div>
							<CardTitle className="text-lg">
								Recommended {tradeName}s
							</CardTitle>
							<CardDescription>
								Top-rated premium subcontractors matching your job
							</CardDescription>
						</div>
					</div>
					{onClose && (
						<Button variant="ghost" size="sm" onClick={onClose}>
							Dismiss
						</Button>
					)}
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				{recommendations.map((sub) => (
					<div
						key={sub.profile_id}
						className="flex items-center gap-4 rounded-lg bg-background/50 p-3 transition-colors hover:bg-background/80"
					>
						<div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
							<Crown className="h-5 w-5 text-accent" />
						</div>
						<div className="min-w-0 flex-1">
							<div className="flex items-center gap-2">
								<span className="truncate font-medium text-foreground">
									{sub.full_name}
								</span>
								<Badge
									variant="outline"
									className="shrink-0 border-accent/50 text-accent"
								>
									<Crown className="mr-1 h-3 w-3" />
									Premium
								</Badge>
							</div>
							<div className="flex items-center gap-3 text-muted-foreground text-sm">
								{sub.company_name && (
									<span className="truncate">{sub.company_name}</span>
								)}
								{sub.years_experience && (
									<span className="flex shrink-0 items-center gap-1">
										<Briefcase className="h-3 w-3" />
										{sub.years_experience} yrs
									</span>
								)}
								{sub.total_reviews > 0 && (
									<span className="flex shrink-0 items-center gap-1">
										<Star className="h-3 w-3 fill-accent text-accent" />
										{Number(sub.avg_rating).toFixed(1)} ({sub.total_reviews})
									</span>
								)}
							</div>
						</div>
						<div className="flex shrink-0 gap-2">
							{invitedIds.has(sub.profile_id) ? (
								<Button
									size="sm"
									variant="ghost"
									disabled
									className="text-success"
								>
									<Check className="mr-1 h-4 w-4" />
									Invited
								</Button>
							) : (
								<Button
									size="sm"
									variant="default"
									onClick={() => handleInvite(sub.profile_id)}
									disabled={invitingId === sub.profile_id}
								>
									<Send className="mr-1 h-4 w-4" />
									{invitingId === sub.profile_id ? "Sending..." : "Invite"}
								</Button>
							)}
							<Button
								size="sm"
								variant="outline"
								onClick={() => handleContact(sub.profile_id)}
							>
								<MessageSquare className="h-4 w-4" />
							</Button>
						</div>
					</div>
				))}
				<p className="pt-2 text-center text-muted-foreground text-xs">
					These verified premium professionals specialise in{" "}
					{tradeName.toLowerCase()} work
				</p>
			</CardContent>
		</Card>
	);
}

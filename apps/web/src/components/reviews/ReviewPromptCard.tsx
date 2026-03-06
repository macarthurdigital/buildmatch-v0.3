import { CheckCircle, Clock, Eye, EyeOff, Star } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { BuilderProfileLink } from "@/components/profile/BuilderProfileLink";
import { SubcontractorProfileLink } from "@/components/profile/SubcontractorProfileLink";

interface ReviewPromptCardProps {
	jobId: string;
	jobTitle: string;
	otherPartyName: string;
	otherPartyProfileId?: string;
	userType: "builder" | "subcontractor";
	hasSubmittedReview: boolean;
	isReviewVisible: boolean;
	otherPartySubmitted?: boolean;
}

export default function ReviewPromptCard({
	jobId,
	jobTitle,
	otherPartyName,
	otherPartyProfileId,
	userType,
	hasSubmittedReview,
	isReviewVisible,
	otherPartySubmitted = false,
}: ReviewPromptCardProps) {
	const reviewsPath =
		userType === "builder" ? "/builder/reviews" : "/subcontractor/reviews";

	const otherPartyLabel = otherPartyProfileId ? (
		userType === "builder" ? (
			<SubcontractorProfileLink
				profileId={otherPartyProfileId}
				displayName={otherPartyName}
				className="font-medium"
			/>
		) : (
			<BuilderProfileLink
				profileId={otherPartyProfileId}
				displayName={otherPartyName}
				className="font-medium"
			/>
		)
	) : (
		<span className="font-medium">{otherPartyName}</span>
	);

	if (hasSubmittedReview && isReviewVisible) {
		return (
			<Card className="border-emerald-200 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20">
				<CardHeader className="pb-3">
					<CardTitle className="flex items-center gap-2 text-emerald-700 text-lg dark:text-emerald-400">
						<CheckCircle className="h-5 w-5" />
						Review Complete
					</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-2 text-emerald-600 text-sm dark:text-emerald-400">
						<Eye className="h-4 w-4" />
						<span>Both reviews are now visible</span>
					</div>
					<Button asChild variant="outline" size="sm" className="mt-3">
						<Link href={reviewsPath as any}>View Reviews</Link>
					</Button>
				</CardContent>
			</Card>
		);
	}

	if (hasSubmittedReview && !isReviewVisible) {
		return (
			<Card className="border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20">
				<CardHeader className="pb-3">
					<CardTitle className="flex items-center gap-2 text-amber-700 text-lg dark:text-amber-400">
						<Clock className="h-5 w-5" />
						Waiting for {otherPartyLabel}'s Review
					</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="flex items-center gap-2 text-amber-600 text-sm dark:text-amber-400">
						<EyeOff className="h-4 w-4" />
						<span>
							Your review will be visible once they submit theirs (or in 7 days)
						</span>
					</div>
					<Button asChild variant="outline" size="sm" className="mt-3">
						<Link href={reviewsPath as any}>View Your Reviews</Link>
					</Button>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card className="border-accent/50 bg-gradient-to-br from-accent/5 to-primary/5">
			<CardHeader className="pb-3">
				<CardTitle className="flex items-center gap-2 text-lg">
					<Star className="h-5 w-5 fill-yellow-500 text-yellow-500" />
					Leave a Review
				</CardTitle>
				<CardDescription>
					Share your experience working with {otherPartyLabel}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<p className="mb-4 text-muted-foreground text-sm">
					Rate across 4 categories. Reviews are hidden until both parties submit
					(blind review system).
				</p>
				<Button asChild className="w-full bg-accent hover:bg-accent/90">
					<Link href={reviewsPath as any}>
						<Star className="mr-2 h-4 w-4" />
						Leave Review Now
					</Link>
				</Button>
			</CardContent>
		</Card>
	);
}

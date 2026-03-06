"use client";

import { Building, MessageSquare, User } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import BuilderProfileDialog from "@/components/profile/BuilderProfileDialog";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import type { SubcontractorPostedByCardProps } from "./types";

/**
 * "Posted By" card for subcontractor job detail.
 * Shows builder info and a Message Builder CTA that opens a conversation.
 */
export function SubcontractorPostedByCard({
	job,
	builderRating,
	onMessageBuilder,
}: SubcontractorPostedByCardProps) {
	if (!job.builder) return null;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">Posted By</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="flex items-center gap-4">
					<div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
						<Building className="h-6 w-6 text-primary" />
					</div>
					<div className="flex-1">
						<div className="flex flex-wrap items-center gap-2">
							<BuilderProfileDialog
								builderProfileId={job.builder_id}
								trigger={
									<div className="inline-flex cursor-pointer items-center gap-2">
										<p className="font-medium hover:underline">
											{job.builder.company_name ||
												job.builder.full_name}
										</p>
										<ProfileRatingBadge
											avgRating={builderRating.avgRating}
											totalReviews={builderRating.totalReviews}
											size="sm"
											profileId={job.builder_id}
											profileName={
												job.builder.company_name ||
												job.builder.full_name
											}
										/>
									</div>
								}
							/>
						</div>
						<p className="text-muted-foreground text-sm">
							{job.builder.full_name}
						</p>
						<Link
							href={`/subcontractor/builder/${job.builder_id}`}
							className="mt-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
						>
							<User className="h-4 w-4" />
							View full profile
						</Link>
					</div>
				</div>
				<Button
					variant="outline"
					className="mt-4 w-full"
					onClick={() => onMessageBuilder(job.builder!.id)}
				>
					<MessageSquare className="mr-2 h-4 w-4" />
					Message Builder
				</Button>
			</CardContent>
		</Card>
	);
}

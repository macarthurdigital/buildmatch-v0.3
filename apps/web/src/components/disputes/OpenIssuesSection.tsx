"use client";

import { formatDistanceToNow, isPast } from "date-fns";
import { AlertTriangle, Clock, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type { DisputeDetails } from "./types";

interface OpenIssuesSectionProps {
	disputes: DisputeDetails[];
	currentUserId: string;
	onRespond: (dispute: DisputeDetails) => void;
}

export default function OpenIssuesSection({
	disputes,
	currentUserId,
	onRespond,
}: OpenIssuesSectionProps) {
	// Filter to only show open issues where current user is the reported party and hasn't responded yet
	const openIssues = disputes.filter(
		(d) =>
			d.reported_party_id === currentUserId &&
			!d.responded_at &&
			d.status !== "resolved" &&
			// Only show issues that have a response deadline (like no-shows)
			d.response_deadline &&
			!isPast(new Date(d.response_deadline)),
	);

	if (openIssues.length === 0) return null;

	const getIssueTypeLabel = (issueType: string) => {
		switch (issueType) {
			case "no_show":
				return "No-Show Report";
			case "quality":
				return "Quality Issue";
			case "delay":
				return "Delay Issue";
			default:
				return "Issue";
		}
	};

	return (
		<Card className="border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20">
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-lg">
					<AlertTriangle className="h-5 w-5 text-amber-600" />
					Issues Requiring Your Response
				</CardTitle>
				<CardDescription>
					The builder has raised{" "}
					{openIssues.length === 1 ? "an issue" : "issues"} that require your
					attention. Please respond within the deadline to share your side of
					the story.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{openIssues.map((issue) => {
					const timeLeft = issue.response_deadline
						? formatDistanceToNow(new Date(issue.response_deadline), {
								addSuffix: false,
							})
						: null;

					return (
						<div
							key={issue.id}
							className="rounded-lg border border-amber-200 bg-white p-4 dark:border-amber-800 dark:bg-background"
						>
							<div className="flex items-start justify-between gap-4">
								<div className="min-w-0 flex-1">
									<div className="mb-1 flex items-center gap-2">
										<Badge
											variant="secondary"
											className="bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300"
										>
											{getIssueTypeLabel(issue.issue_type)}
										</Badge>
										{timeLeft && (
											<span className="flex items-center gap-1 text-muted-foreground text-xs">
												<Clock className="h-3 w-3" />
												{timeLeft} to respond
											</span>
										)}
									</div>
									<h4 className="mb-1 font-medium text-foreground">
										{issue.title}
									</h4>
									<p className="line-clamp-2 whitespace-pre-wrap text-muted-foreground text-sm">
										{issue.description}
									</p>
									{issue.evidence_urls && issue.evidence_urls.length > 0 && (
										<p className="mt-2 text-muted-foreground text-xs">
											{issue.evidence_urls.length} supporting document
											{issue.evidence_urls.length !== 1 ? "s" : ""} attached
										</p>
									)}
								</div>
								<Button onClick={() => onRespond(issue)} className="shrink-0">
									<MessageSquare className="mr-2 h-4 w-4" />
									Respond
								</Button>
							</div>
							<div className="mt-3 rounded bg-amber-50 p-3 text-amber-800 text-sm dark:bg-amber-950/50 dark:text-amber-200">
								<strong>Note:</strong> You can accept the report, provide
								evidence to dispute it, or explain your position. If you don't
								respond within the deadline, this may affect your platform
								reputation.
							</div>
						</div>
					);
				})}
			</CardContent>
		</Card>
	);
}

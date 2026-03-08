"use client";

import { ArrowRight, Bell, Briefcase, Calendar, CheckCircle2, DollarSign, MapPin } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useJobNotificationCounts } from "@/hooks/useJobNotificationCounts";
import type { JobWithBid, MilestoneInfo } from "@/hooks/useSubcontractorJobs";
import { format } from "date-fns";
import { TRADE_TYPE_LABELS } from "@/lib/types";

function getStatusBadge(status: string) {
	switch (status) {
		case "in_progress":
			return <Badge className="bg-blue-500">In Progress</Badge>;
		case "completed":
			return <Badge className="bg-green-500">Completed</Badge>;
		default:
			return <Badge variant="secondary">{status}</Badge>;
	}
}

interface JobCardProps {
	job: JobWithBid;
	milestones: Record<string, MilestoneInfo>;
	showMilestones?: boolean;
	notificationCount?: number;
}

function JobCard({ job, milestones, showMilestones = false, notificationCount = 0 }: JobCardProps) {
	const milestoneInfo = milestones[job.id];
	return (
		<Card className="transition-shadow hover:shadow-md">
			<CardContent className="p-6">
				<div className="flex flex-col gap-4">
					<div className="flex items-start justify-between">
						<div className="flex-1">
							<div className="mb-2 flex items-center gap-2">
								<h3 className="font-semibold text-lg">{job.title}</h3>
								{getStatusBadge(job.status)}
								{notificationCount > 0 && (
									<Badge variant="destructive" className="flex items-center gap-1 px-2 py-0.5 text-xs">
										<Bell className="h-3 w-3" />
										{notificationCount}
									</Badge>
								)}
							</div>
							<p className="mb-3 line-clamp-2 text-muted-foreground text-sm">
								{job.description}
							</p>
						</div>
					</div>
					<div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
						<div className="flex items-center gap-2 text-muted-foreground">
							<Briefcase className="h-4 w-4" />
							<span>{TRADE_TYPE_LABELS[job.trade_type] || job.trade_type}</span>
						</div>
						<div className="flex items-center gap-2 text-muted-foreground">
							<MapPin className="h-4 w-4" />
							<span>{job.location}</span>
						</div>
						<div className="flex items-center gap-2 text-muted-foreground">
							<DollarSign className="h-4 w-4" />
							<span className="font-medium text-foreground">
								${job.bid_amount.toLocaleString()}
							</span>
						</div>
						{job.builder_company && (
							<div className="flex items-center gap-2 text-muted-foreground">
								<span>Builder: {job.builder_company}</span>
							</div>
						)}
					</div>
					{showMilestones && milestoneInfo && milestoneInfo.total > 0 && (
						<div className="flex items-center gap-4 border-t pt-2">
							<div className="flex items-center gap-2 text-sm">
								<CheckCircle2 className="h-4 w-4 text-green-500" />
								<span>
									{milestoneInfo.completed}/{milestoneInfo.total} milestones
									completed
								</span>
							</div>
							{milestoneInfo.pending_approval > 0 && (
								<Badge
									variant="outline"
									className="border-amber-300 text-amber-600"
								>
									{milestoneInfo.pending_approval} pending approval
								</Badge>
							)}
						</div>
					)}
					{job.start_date && (
						<div className="flex items-center gap-2 text-muted-foreground text-sm">
							<Calendar className="h-4 w-4" />
							<span>
								Started: {format(new Date(job.start_date), "MMM d, yyyy")}
								{job.end_date &&
									` • Completed: ${format(new Date(job.end_date), "MMM d, yyyy")}`}
							</span>
						</div>
					)}
					<div className="flex justify-end pt-2">
						<Button asChild variant="outline" size="sm">
							<Link href={`/subcontractor/jobs/${job.id}`}>
								View Details
								<ArrowRight className="ml-2 h-4 w-4" />
							</Link>
						</Button>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}

export interface ActiveJobsTabProps {
	activeJobs: JobWithBid[];
	milestones: Record<string, MilestoneInfo>;
}

export function ActiveJobsTab({ activeJobs, milestones }: ActiveJobsTabProps) {
	const notificationCounts = useJobNotificationCounts();

	if (activeJobs.length === 0) {
		return (
			<Card>
				<CardContent className="py-12 text-center">
					<Briefcase className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<h3 className="mb-2 font-medium text-lg">No Active Jobs</h3>
					<p className="mb-4 text-muted-foreground">
						You don&apos;t have any jobs in progress right now.
					</p>
					<Button asChild>
						<Link href="/subcontractor/jobs">Browse Available Jobs</Link>
					</Button>
				</CardContent>
			</Card>
		);
	}
	return (
		<div className="space-y-4">
			{activeJobs.map((job) => (
				<JobCard
					key={job.id}
					job={job}
					milestones={milestones}
					showMilestones
					notificationCount={notificationCounts[job.id] ?? 0}
				/>
			))}
		</div>
	);
}

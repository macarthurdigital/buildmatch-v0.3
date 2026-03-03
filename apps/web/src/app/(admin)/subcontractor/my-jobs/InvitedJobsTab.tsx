"use client";

import { ArrowRight, Briefcase, DollarSign, Mail, MapPin } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useInvitedJobs, type InvitedJob } from "@/hooks/useInvitedJobs";
import { useAuth } from "@/hooks/useAuth";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import { format } from "date-fns";

export function InvitedJobsTab() {
	const { profile } = useAuth();
	const { invitedJobs, loading } = useInvitedJobs(profile?.id);

	if (loading) {
		return (
			<div className="grid gap-4">
				{[1, 2].map((i) => (
					<Card key={i}>
						<CardContent className="p-6">
							<Skeleton className="mb-4 h-6 w-1/3" />
							<Skeleton className="mb-2 h-4 w-full" />
							<Skeleton className="h-4 w-2/3" />
						</CardContent>
					</Card>
				))}
			</div>
		);
	}

	if (invitedJobs.length === 0) {
		return (
			<Card>
				<CardContent className="py-12 text-center">
					<Mail className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<h3 className="mb-2 font-medium text-lg">No Invitations</h3>
					<p className="mb-4 text-muted-foreground">
						You don&apos;t have any pending job invitations right now.
					</p>
					<Button asChild>
						<Link href="/subcontractor/jobs">Browse Available Jobs</Link>
					</Button>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="grid gap-4">
			{invitedJobs.map((job: InvitedJob) => (
				<Card
					key={job.id}
					className="transition-shadow hover:shadow-md border-primary/20"
				>
					<CardContent className="p-6">
						<div className="flex flex-col gap-4">
							<div className="flex items-start justify-between">
								<div className="flex-1">
									<div className="mb-2 flex items-center gap-2">
										<h3 className="font-semibold text-lg">{job.title}</h3>
										<Badge className="border-primary/20 bg-primary/10 text-primary">
											<Mail className="mr-1 h-3 w-3" />
											Invited
										</Badge>
									</div>
									<p className="mb-3 line-clamp-2 text-muted-foreground text-sm">
										{job.description}
									</p>
								</div>
							</div>
							<div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
								<div className="flex items-center gap-2 text-muted-foreground">
									<Briefcase className="h-4 w-4" />
									<span>
										{TRADE_TYPE_LABELS[job.trade_type] || job.trade_type}
									</span>
								</div>
								<div className="flex items-center gap-2 text-muted-foreground">
									<MapPin className="h-4 w-4" />
									<span>{job.location}</span>
								</div>
								<div className="flex items-center gap-2 text-muted-foreground">
									<DollarSign className="h-4 w-4" />
									<span className="font-medium text-foreground">
										{job.budget_min != null && job.budget_max != null
											? `$${job.budget_min.toLocaleString()} – $${job.budget_max.toLocaleString()}`
											: "Budget not specified"}
									</span>
								</div>
								{job.builder_company && (
									<div className="flex items-center gap-2 text-muted-foreground">
										<span>Builder: {job.builder_company}</span>
									</div>
								)}
							</div>
							<div className="flex items-center justify-between border-t pt-2">
								<span className="text-muted-foreground text-xs">
									Invited {format(new Date(job.invited_at), "dd MMM yyyy")}
								</span>
								<Button asChild size="sm">
									<Link href={`/subcontractor/jobs/${job.id}`}>
										View & Bid
										<ArrowRight className="ml-2 h-4 w-4" />
									</Link>
								</Button>
							</div>
						</div>
					</CardContent>
				</Card>
			))}
		</div>
	);
}

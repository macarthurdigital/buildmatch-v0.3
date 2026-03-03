"use client";

import {
	Clock,
	ExternalLink,
	FileText,
	History,
	Mail,
} from "lucide-react";
import PageHeader from "@/components/portal/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	ActiveJobsTab,
} from "@/app/(admin)/subcontractor/my-jobs/ActiveJobsTab";
import { JobHistoryTab } from "@/app/(admin)/subcontractor/my-jobs/JobHistoryTab";
import { InvitedJobsTab } from "@/app/(admin)/subcontractor/my-jobs/InvitedJobsTab";
import { MyBidsTab } from "@/app/(admin)/subcontractor/my-jobs/MyBidsTab";
import { ExternalJobsTabContent } from "@/app/(admin)/subcontractor/my-jobs/ExternalJobsTabContent";
import {
	type JobWithBid,
	type MilestoneInfo,
	useSubcontractorJobs,
} from "@/hooks/useSubcontractorJobs";
import { useInvitedJobs } from "@/hooks/useInvitedJobs";
import { useSubcontractorBids } from "@/hooks/useSubcontractorBids";
import { useExternalJobs } from "@/hooks/useExternalJobs";
import { useAuth } from "@/hooks/useAuth";

export default function SubcontractorMyJobs() {
	const { profile } = useAuth();
	const {
		activeJobs,
		completedJobs,
		milestones,
		loading,
	} = useSubcontractorJobs(profile?.id);
	const { invitedJobs } = useInvitedJobs(profile?.id);
	const { bids } = useSubcontractorBids(profile?.id);
	const { data: externalJobs } = useExternalJobs();

	const pendingBidsCount = bids.filter((b) => b.status === "pending").length;

	if (loading) {
		return (
			<div className="space-y-6">
				<Skeleton className="h-8 w-48" />
				<div className="space-y-4">
					{[1, 2, 3].map((i) => (
						<Skeleton key={i} className="h-48 w-full" />
					))}
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<PageHeader
				title="My Jobs"
				description="Manage your active jobs, bids, and work history"
			/>

			<Tabs defaultValue="active" className="space-y-6">
				<TabsList>
					<TabsTrigger value="active" className="gap-2">
						<Clock className="h-4 w-4" />
						Active Jobs
						{activeJobs.length > 0 && (
							<Badge variant="secondary" className="ml-1">
								{activeJobs.length}
							</Badge>
						)}
					</TabsTrigger>
					<TabsTrigger value="invited" className="gap-2">
						<Mail className="h-4 w-4" />
						Invited
						{invitedJobs.length > 0 && (
							<Badge variant="secondary" className="ml-1">
								{invitedJobs.length}
							</Badge>
						)}
					</TabsTrigger>
					<TabsTrigger value="bids" className="gap-2">
						<FileText className="h-4 w-4" />
						My Bids
						{pendingBidsCount > 0 && (
							<Badge variant="secondary" className="ml-1">
								{pendingBidsCount}
							</Badge>
						)}
					</TabsTrigger>
					<TabsTrigger value="history" className="gap-2">
						<History className="h-4 w-4" />
						Job History
						{completedJobs.length > 0 && (
							<Badge variant="secondary" className="ml-1">
								{completedJobs.length}
							</Badge>
						)}
					</TabsTrigger>
					<TabsTrigger value="external" className="gap-2">
						<ExternalLink className="h-4 w-4" />
						External Jobs
						{(externalJobs?.length ?? 0) > 0 && (
							<Badge variant="secondary" className="ml-1">
								{externalJobs?.length}
							</Badge>
						)}
					</TabsTrigger>
				</TabsList>

				<TabsContent value="active" className="space-y-4">
					<ActiveJobsTab activeJobs={activeJobs} milestones={milestones} />
				</TabsContent>

				<TabsContent value="invited" className="space-y-4">
					<InvitedJobsTab />
				</TabsContent>

				<TabsContent value="bids" className="space-y-4">
					<MyBidsTab />
				</TabsContent>

				<TabsContent value="history" className="space-y-4">
					<JobHistoryTab completedJobs={completedJobs} />
				</TabsContent>

				<TabsContent value="external" className="space-y-4">
					<ExternalJobsTabContent />
				</TabsContent>
			</Tabs>
		</div>
	);
}

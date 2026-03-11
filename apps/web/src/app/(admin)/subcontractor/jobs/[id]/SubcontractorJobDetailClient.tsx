"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import SubcontractorDefectsSection from "@/components/defects/SubcontractorDefectsSection";
import JobActivityLog from "@/components/jobs/JobActivityLog";
import JobDetailDisputesClient from "@/components/jobs/JobDetailDisputesClient";
import StartDateRequestBanner from "@/components/jobs/StartDateRequestBanner";
import VariationsSection from "@/components/variations/VariationsSection";
import { RefundRequestDialog, RefundRequestsSection } from "@/components/refunds";
import SubcontractorDocumentsTab from "@/components/subcontractor-projects/SubcontractorDocumentsTab";
import SubcontractorSiteDiaryTab from "@/components/subcontractor-projects/SubcontractorSiteDiaryTab";
import SubcontractorTimesheetsTab from "@/components/subcontractor-projects/SubcontractorTimesheetsTab";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useJobMilestones } from "@/hooks/useJobMilestones";
import { supabase } from "@/integrations/supabase/client";
import type { TradeType } from "@/lib/types";

interface JobDetail {
	id: string;
	title: string;
	builder_id: string;
	project_id: string | null;
	trade_type: TradeType;
	status: string;
	proposed_start_date: string | null;
	confirmed_start_date: string | null;
	start_date_status: string | null;
	builder_suggested_start_date: string | null;
}

export default function SubcontractorJobDetailClient() {
	const params = useParams();
	const jobId = params?.id as string | undefined;
	const { profile } = useAuth();
	const {
		milestones,
		loading: milestonesLoading,
		refetch: refetchMilestones,
	} = useJobMilestones(jobId);
	const [job, setJob] = useState<JobDetail | null>(null);
	const [projectName, setProjectName] = useState<string | null>(null);
	const [isAcceptedSub, setIsAcceptedSub] = useState(false);
	const [loading, setLoading] = useState(true);
	const [refundRequestDialogOpen, setRefundRequestDialogOpen] = useState(false);

	const fetchJobDetail = useCallback(async () => {
		if (!jobId || !profile?.id) return;
		setLoading(true);
		try {
			const { data: jobData, error: jobError } = await supabase
				.from("jobs")
				.select(
					"id, title, builder_id, project_id, trade_type, status, proposed_start_date, confirmed_start_date, start_date_status, builder_suggested_start_date",
				)
				.eq("id", jobId)
				.single();

			if (jobError || !jobData) {
				setJob(null);
				setProjectName(null);
				setIsAcceptedSub(false);
				return;
			}
			setJob(jobData as JobDetail);

			if (jobData.project_id) {
				const { data: projectData } = await supabase
					.from("builder_projects")
					.select("name")
					.eq("id", jobData.project_id)
					.single();
				setProjectName(projectData?.name ?? null);
			} else {
				setProjectName(null);
			}

			const { data: bidData } = await supabase
				.from("bids")
				.select("subcontractor_id")
				.eq("job_id", jobId)
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted")
				.maybeSingle();

			setIsAcceptedSub(!!bidData);
		} catch {
			setJob(null);
			setProjectName(null);
			setIsAcceptedSub(false);
		} finally {
			setLoading(false);
		}
	}, [jobId, profile?.id]);

	useEffect(() => {
		fetchJobDetail();
	}, [fetchJobDetail]);

	if (!jobId) {
		return (
			<div className="space-y-6">
				<p className="text-muted-foreground">Job not found.</p>
			</div>
		);
	}

	const subcontractorName =
		profile?.company_name || profile?.full_name || "Subcontractor";

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Job Details</h1>
				<p className="text-muted-foreground">Job ID: {jobId}</p>
				<Link
					href="/subcontractor/jobs"
					className="mt-2 inline-block text-primary text-sm hover:underline"
				>
					← Back to Available Jobs
				</Link>
			</div>

			{!loading && job && isAcceptedSub && profile && (
				<StartDateRequestBanner
					jobId={jobId}
					proposedStartDate={job.proposed_start_date}
					confirmedStartDate={job.confirmed_start_date}
					startDateStatus={
						(job.start_date_status as
							| "none"
							| "proposed"
							| "approved"
							| "alternate_proposed") ?? "none"
					}
					builderSuggestedStartDate={job.builder_suggested_start_date}
					builderId={job.builder_id}
					subcontractorId={profile.id}
					subcontractorName={subcontractorName}
					jobTitle={job.title}
					role="subcontractor"
					onUpdated={fetchJobDetail}
				/>
			)}

			{!loading && job && isAcceptedSub && profile && (
				<>
					<RefundRequestsSection
						jobId={jobId}
						onSuccess={fetchJobDetail}
					/>
					<div className="flex items-center justify-between gap-2">
						<span className="text-muted-foreground text-sm">
							Request a refund for a payment on this job
						</span>
						<Button
							variant="outline"
							size="sm"
							onClick={() => setRefundRequestDialogOpen(true)}
						>
							Request refund
						</Button>
					</div>
					<RefundRequestDialog
						jobId={jobId}
						open={refundRequestDialogOpen}
						onOpenChange={setRefundRequestDialogOpen}
						onSuccess={fetchJobDetail}
					/>
				</>
			)}

			<JobDetailDisputesClient
				jobId={jobId}
				userType="subcontractor"
				milestones={milestones}
				loading={milestonesLoading}
				onMilestonesChange={refetchMilestones}
			/>

			{!loading && job && isAcceptedSub && profile?.id && (
				<VariationsSection
					jobId={jobId}
					jobTitle={job.title}
					isBuilder={false}
					currentUserId={profile.id}
					otherPartyId={job.builder_id}
					otherPartyRole="builder"
				/>
			)}

			{!loading && job && isAcceptedSub && (
				<Tabs defaultValue="documents" className="w-full">
					<TabsList className="grid w-full grid-cols-3">
						<TabsTrigger value="documents">Documents</TabsTrigger>
						<TabsTrigger value="site-diary">Site Diary</TabsTrigger>
						<TabsTrigger value="timesheets">Timesheets</TabsTrigger>
					</TabsList>
					<TabsContent value="documents" className="mt-4">
						<SubcontractorDocumentsTab
							jobId={jobId}
							projectId={job.project_id}
							projectName={projectName || job.title || "Project"}
							readOnly={false}
						/>
					</TabsContent>
					<TabsContent value="site-diary" className="mt-4">
						<SubcontractorSiteDiaryTab
							jobId={jobId}
							projectId={job.project_id}
							projectName={projectName || job.title || "Project"}
							readOnly={false}
						/>
					</TabsContent>
					<TabsContent value="timesheets" className="mt-4">
						<SubcontractorTimesheetsTab jobId={jobId} />
					</TabsContent>
				</Tabs>
			)}

			<JobActivityLog jobId={jobId} />

			<SubcontractorDefectsSection jobId={jobId} />
		</div>
	);
}

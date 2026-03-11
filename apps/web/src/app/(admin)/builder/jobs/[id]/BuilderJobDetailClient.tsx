"use client";

import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import JobDefectsSection from "@/components/defects/JobDefectsSection";
import InviteContactsDialog from "@/components/jobs/InviteContactsDialog";
import JobActivityLog from "@/components/jobs/JobActivityLog";
import JobDetailDisputesClient from "@/components/jobs/JobDetailDisputesClient";
import JobDocumentsSection from "@/components/jobs/JobDocumentsSection";
import PremiumRecommendations from "@/components/jobs/PremiumRecommendations";
import StartDateRequestBanner from "@/components/jobs/StartDateRequestBanner";
import VariationsSection from "@/components/variations/VariationsSection";
import { RefundRequestsDialog } from "@/components/refunds";
import BuilderSiteVisitCard from "@/components/site-visits/BuilderSiteVisitCard";
import type { SiteVisitRequest } from "@/components/site-visits/SiteVisitStatus";
import { Button } from "@/components/ui/button";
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

interface AcceptedBidSub {
	subcontractor_id: string;
	full_name: string;
	company_name: string | null;
}

export default function BuilderJobDetailClient() {
	const params = useParams();
	const jobId = params?.id as string | undefined;
	const { profile } = useAuth();
	const {
		milestones,
		loading: milestonesLoading,
		refetch: refetchMilestones,
	} = useJobMilestones(jobId);
	const [job, setJob] = useState<JobDetail | null>(null);
	const [acceptedSub, setAcceptedSub] = useState<AcceptedBidSub | null>(null);
	const [loading, setLoading] = useState(true);
	const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
	const [refundRequestsDialogOpen, setRefundRequestsDialogOpen] = useState(false);
	const [siteVisitRequests, setSiteVisitRequests] = useState<
		(SiteVisitRequest & {
			subcontractor?: {
				id: string;
				full_name: string;
				company_name: string | null;
			};
		})[]
	>([]);
	const [siteVisitActionLoading, setSiteVisitActionLoading] = useState(false);

	const fetchJobDetail = useCallback(async () => {
		if (!jobId) return;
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
				return;
			}
			setJob(jobData as JobDetail);

			const { data: bidData } = await supabase
				.from("bids")
				.select(
					"subcontractor_id, subcontractor:profiles!bids_subcontractor_id_fkey(full_name, company_name)",
				)
				.eq("job_id", jobId)
				.eq("status", "accepted")
				.limit(1)
				.maybeSingle();

			if (bidData?.subcontractor) {
				const sub = bidData.subcontractor as {
					full_name: string;
					company_name: string | null;
				};
				setAcceptedSub({
					subcontractor_id: bidData.subcontractor_id,
					full_name: sub.full_name ?? "Subcontractor",
					company_name: sub.company_name ?? null,
				});
			} else {
				setAcceptedSub(null);
			}

			// Fetch site visit requests for this job (builder view)
			const { data: siteVisitData } = await supabase
				.from("site_visit_requests")
				.select(
					"*, subcontractor:profiles!site_visit_requests_subcontractor_id_fkey(id, full_name, company_name)",
				)
				.eq("job_id", jobId)
				.order("created_at", { ascending: false });

			if (siteVisitData) {
				setSiteVisitRequests(
					siteVisitData as (SiteVisitRequest & {
						subcontractor?: {
							id: string;
							full_name: string;
							company_name: string | null;
						};
					})[],
				);
			} else {
				setSiteVisitRequests([]);
			}
		} catch {
			setJob(null);
			setAcceptedSub(null);
		} finally {
			setLoading(false);
		}
	}, [jobId]);

	useEffect(() => {
		fetchJobDetail();
	}, [fetchJobDetail]);

	const handleSiteVisitAccept = useCallback(
		async (requestId: string, acceptedDate: string, notes: string) => {
			setSiteVisitActionLoading(true);
			try {
				const { error } = await supabase
					.from("site_visit_requests")
					.update({
						status: "accepted",
						accepted_date: acceptedDate,
						builder_notes: notes || null,
					})
					.eq("id", requestId)
					.eq("job_id", jobId!);
				if (!error) await fetchJobDetail();
			} finally {
				setSiteVisitActionLoading(false);
			}
		},
		[jobId, fetchJobDetail],
	);

	const handleSiteVisitReject = useCallback(
		async (requestId: string, notes: string) => {
			setSiteVisitActionLoading(true);
			try {
				const { error } = await supabase
					.from("site_visit_requests")
					.update({
						status: "rejected",
						builder_notes: notes || null,
					})
					.eq("id", requestId)
					.eq("job_id", jobId!);
				if (!error) await fetchJobDetail();
			} finally {
				setSiteVisitActionLoading(false);
			}
		},
		[jobId, fetchJobDetail],
	);

	if (!jobId) {
		return (
			<div className="container py-8">
				<p className="text-muted-foreground">Job not found.</p>
			</div>
		);
	}

	const isOpenForBids = job?.status === "open" || job?.status === "draft";
	const subcontractorName =
		acceptedSub?.company_name || acceptedSub?.full_name || "Subcontractor";

	return (
		<div className="container space-y-6 py-8">
			<div>
				<Link
					href="/builder/jobs"
					className="mb-2 inline-block text-primary text-sm hover:underline"
				>
					← Back to Jobs
				</Link>
				<h1 className="font-bold text-2xl text-foreground">Job Detail</h1>
				<p className="mt-1 text-muted-foreground">Job ID: {jobId}</p>
			</div>

			{!loading && job && profile?.id === job.builder_id && acceptedSub && (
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
					subcontractorId={acceptedSub.subcontractor_id}
					subcontractorName={subcontractorName}
					jobTitle={job.title}
					role="builder"
					onUpdated={fetchJobDetail}
				/>
			)}

			{!loading && job && profile?.id === job.builder_id && acceptedSub && (
				<div className="flex items-center justify-between gap-2">
					<span className="text-muted-foreground text-sm">
						Review and respond to subcontractor refund requests
					</span>
					<Button
						variant="outline"
						size="sm"
						onClick={() => setRefundRequestsDialogOpen(true)}
					>
						Refund requests
					</Button>
					<RefundRequestsDialog
						jobId={jobId}
						open={refundRequestsDialogOpen}
						onOpenChange={setRefundRequestsDialogOpen}
						onSuccess={() => {
							refetchMilestones();
							fetchJobDetail();
						}}
					/>
				</div>
			)}

			<JobDetailDisputesClient
				jobId={jobId}
				userType="builder"
				milestones={milestones}
				loading={milestonesLoading}
				onMilestonesChange={refetchMilestones}
				jobTitle={job?.title ?? ""}
				reporterId={profile?.id ?? ""}
				reportedPartyId={acceptedSub?.subcontractor_id}
				reportedPartyName={subcontractorName}
			/>

			<JobDocumentsSection
				jobId={jobId}
				isBuilder={true}
				projectId={job?.project_id ?? undefined}
				onRefresh={fetchJobDetail}
			/>

			{!loading && job && profile?.id === job.builder_id && acceptedSub && profile?.id && (
				<VariationsSection
					jobId={jobId}
					jobTitle={job.title}
					isBuilder={true}
					currentUserId={profile.id}
					otherPartyId={acceptedSub.subcontractor_id}
					otherPartyRole="subcontractor"
				/>
			)}

			{!loading && job && profile?.id === job.builder_id && (
				<section className="space-y-3">
					<h2 className="font-semibold text-lg">Site visit requests</h2>
					{siteVisitRequests.length === 0 ? (
						<p className="text-muted-foreground text-sm">
							No site visit requests for this job.
						</p>
					) : (
						<div className="space-y-3">
							{siteVisitRequests.map((request) => (
								<BuilderSiteVisitCard
									key={request.id}
									request={request}
									onAccept={handleSiteVisitAccept}
									onReject={handleSiteVisitReject}
									loading={siteVisitActionLoading}
								/>
							))}
						</div>
					)}
				</section>
			)}

			<JobActivityLog jobId={jobId} />

			{!loading && job && isOpenForBids && profile?.id === job.builder_id && (
				<>
					<div className="flex items-center justify-between gap-2">
						<span className="text-muted-foreground text-sm">
							Invite preferred contacts to bid on this job
						</span>
						<Button
							variant="outline"
							size="sm"
							onClick={() => setInviteDialogOpen(true)}
						>
							<UserPlus className="mr-2 h-4 w-4" />
							Invite Contacts
						</Button>
					</div>
					<InviteContactsDialog
						open={inviteDialogOpen}
						onOpenChange={setInviteDialogOpen}
						jobId={jobId}
						jobTitle={job.title}
						builderId={job.builder_id}
						onSuccess={fetchJobDetail}
					/>
					<PremiumRecommendations tradeType={job.trade_type} jobId={jobId} />
				</>
			)}

			<JobDefectsSection jobId={jobId} />
		</div>
	);
}

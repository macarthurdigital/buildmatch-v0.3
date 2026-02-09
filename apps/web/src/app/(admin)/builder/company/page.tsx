"use client";
import PageHeader from "@/components/portal/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { useCompanyData } from "./useCompanyData";
import { CreateCompanyCard } from "./CreateCompanyCard";
import { PendingApprovalCard } from "./PendingApprovalCard";
import { CompanyInvitesCard } from "./CompanyInvitesCard";
import { MembersTableCard } from "./MembersTableCard";

export default function BuilderCompanyPage() {
	const data = useCompanyData();

	return (
		<div className="min-w-0 max-w-full overflow-hidden space-y-6">
			<PageHeader
				title="Company"
				description="Invite site managers and approve access to your company."
			/>

			{data.loading ? (
				<Card className="min-w-0">
					<CardContent className="py-8 text-muted-foreground text-sm">
						Loading…
					</CardContent>
				</Card>
			) : !data.company ? (
				<CreateCompanyCard
					companyName={data.companyName}
					setCompanyName={data.setCompanyName}
					onCreateCompany={data.handleCreateCompany}
				/>
			) : data.myMembership?.status === "pending" ? (
				<PendingApprovalCard companyName={data.company.name} />
			) : (
				<>
					<CompanyInvitesCard
						company={data.company}
						myMembership={data.myMembership}
						isAdmin={data.isAdmin}
						invites={data.invites}
						invitedEmail={data.invitedEmail}
						setInvitedEmail={data.setInvitedEmail}
						onCreateInvite={data.handleCreateInvite}
						copyText={data.copyText}
					/>
					<MembersTableCard
						memberships={data.memberships}
						isAdmin={data.isAdmin}
						onApprove={data.approveMember}
						onRevoke={data.revokeMember}
					/>
				</>
			)}
		</div>
	);
}

"use client";
import PageHeader from "@/components/portal/PageHeader";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { SiteManagerPermissionsDialog } from "@/components/company/SiteManagerPermissionsDialog";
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
						creatingInvite={data.creatingInvite}
						invites={data.invites}
						invitedEmail={data.invitedEmail}
						setInvitedEmail={data.setInvitedEmail}
						inviteRole={data.inviteRole}
						setInviteRole={data.setInviteRole}
						onCreateInvite={data.handleCreateInvite}
						onCancelInvite={data.handleCancelInvite}
						copyText={data.copyText}
					/>
					<MembersTableCard
						memberships={data.memberships}
						isAdmin={data.isAdmin}
						onApprove={data.approveMember}
						onRevoke={(id) =>
							data.setRevokeTarget({
								id,
								name:
									data.memberships.find((m) => m.id === id)?.profile?.full_name ??
									"this member",
							})
						}
						onOpenAccess={(m) => {
							data.setSelectedMembership(m);
							data.setPermissionsDialogOpen(true);
						}}
					/>

					<SiteManagerPermissionsDialog
						open={data.permissionsDialogOpen}
						onOpenChange={data.setPermissionsDialogOpen}
						membership={data.selectedMembership}
						companyId={data.company?.id ?? ""}
						onSaved={data.loadCompany}
					/>

					<AlertDialog
						open={!!data.revokeTarget}
						onOpenChange={(open) => !open && data.setRevokeTarget(null)}
					>
						<AlertDialogContent>
							<AlertDialogHeader>
								<AlertDialogTitle>Revoke access?</AlertDialogTitle>
								<AlertDialogDescription>
									Are you sure you want to revoke access for{" "}
									<span className="font-medium text-foreground">
										{data.revokeTarget?.name}
									</span>
									? They will no longer be able to access your company&apos;s
									projects.
								</AlertDialogDescription>
							</AlertDialogHeader>
							<AlertDialogFooter>
								<AlertDialogCancel>Cancel</AlertDialogCancel>
								<AlertDialogAction
									onClick={data.confirmRevoke}
									className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
								>
									Revoke Access
								</AlertDialogAction>
							</AlertDialogFooter>
						</AlertDialogContent>
					</AlertDialog>
				</>
			)}
		</div>
	);
}

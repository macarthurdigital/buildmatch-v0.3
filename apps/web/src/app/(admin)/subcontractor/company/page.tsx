"use client";

import { useState, useCallback } from "react";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useSubCompanyData } from "@/hooks/useSubCompanyData";
import type { SubCompanyRole } from "@/lib/types";
import { CreateSubCompanyCard } from "@/components/sub-company/CreateSubCompanyCard";
import { PendingApprovalCard } from "@/components/sub-company/PendingApprovalCard";
import { SubCompanyInvitesCard } from "@/components/sub-company/SubCompanyInvitesCard";
import { SubCompanyMembersCard } from "@/components/sub-company/SubCompanyMembersCard";

export default function SubcontractorCompanyPage() {
	const { toast } = useToast();
	const data = useSubCompanyData();

	const [companyName, setCompanyName] = useState("");
	const [invitedEmail, setInvitedEmail] = useState("");
	const [inviteRole, setInviteRole] = useState<SubCompanyRole>("foreman");
	const [revokeTarget, setRevokeTarget] = useState<{
		id: string;
		name: string;
	} | null>(null);
	const [creating, setCreating] = useState(false);
	const [joinCode, setJoinCode] = useState("");
	const [joining, setJoining] = useState(false);
	const [editCompanyName, setEditCompanyName] = useState("");
	const [updatingName, setUpdatingName] = useState(false);

	const copyText = useCallback(
		(text: string, successMsg: string) => {
			if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
				navigator.clipboard.writeText(text).then(
					() => toast({ title: "Copied", description: successMsg }),
					() =>
						toast({
							title: "Copy failed",
							variant: "destructive",
						}),
				);
			} else {
				toast({ title: "Copied", description: successMsg });
			}
		},
		[toast],
	);

	const handleCreateCompany = useCallback(async () => {
		const name = companyName.trim();
		if (!name) return;
		setCreating(true);
		try {
			await data.createCompany(name);
			toast({ title: "Company created" });
			setCompanyName("");
		} catch (e) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Failed to create company",
				variant: "destructive",
			});
		} finally {
			setCreating(false);
		}
	}, [companyName, data, toast]);

	const handleCreateInvite = useCallback(async () => {
		const email = invitedEmail.trim();
		if (!email) return;
		try {
			const result = await data.createInvite(email, inviteRole);
			if (result.emailSent) {
				toast({
					title: "Invite created",
					description: `Email sent to ${email}.`,
				});
			} else {
				toast({
					title: "Invite created",
					description:
						result.emailError ??
						"Email could not be sent. Share the signup link manually.",
				});
			}
			setInvitedEmail("");
		} catch (e) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Failed to create invite",
				variant: "destructive",
			});
		}
	}, [invitedEmail, inviteRole, data, toast]);

	const handleCancelInvite = useCallback(
		async (inviteId: string) => {
			try {
				await data.cancelInvite(inviteId);
				toast({ title: "Invite cancelled" });
			} catch (e) {
				toast({
					title: "Error",
					description: e instanceof Error ? e.message : "Failed to cancel invite",
					variant: "destructive",
				});
			}
		},
		[data, toast],
	);

	const handleAcceptInvite = useCallback(async () => {
		const code = joinCode.trim().toUpperCase();
		if (!code) return;
		setJoining(true);
		try {
			await data.acceptInvite(code);
			toast({ title: "Joined company" });
			setJoinCode("");
			data.refetch();
		} catch (e) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Failed to join",
				variant: "destructive",
			});
		} finally {
			setJoining(false);
		}
	}, [joinCode, data, toast]);

	const handleConfirmRevoke = useCallback(async () => {
		if (!revokeTarget) return;
		try {
			await data.revokeMember(revokeTarget.id);
			toast({ title: "Access revoked" });
			setRevokeTarget(null);
		} catch (e) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Failed to revoke",
				variant: "destructive",
			});
		}
	}, [revokeTarget, data, toast]);

	const handleUpdateCompanyName = useCallback(async () => {
		const name = editCompanyName.trim();
		if (!name || name === data.company?.name) return;
		setUpdatingName(true);
		try {
			await data.updateCompanyName(name);
			toast({ title: "Company name updated" });
		} catch (e) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Failed to update name",
				variant: "destructive",
			});
		} finally {
			setUpdatingName(false);
		}
	}, [editCompanyName, data.company?.name, data, toast]);

	const myMembership = data.myMembershipId
		? data.members.find((m) => m.id === data.myMembershipId) ?? null
		: null;
	const isPending = myMembership?.status === "pending";

	return (
		<div className="min-w-0 max-w-full overflow-hidden space-y-6">
			<PageHeader
				title="Company"
				description="Manage your team, invites, and job assignments."
			/>

			{data.loading ? (
				<Card className="min-w-0">
					<CardContent className="py-8 text-muted-foreground text-sm">
						Loading…
					</CardContent>
				</Card>
			) : !data.company ? (
				<>
					<CreateSubCompanyCard
						companyName={companyName}
						setCompanyName={setCompanyName}
						onCreateCompany={handleCreateCompany}
						creating={creating}
					/>
					<Card className="min-w-0">
						<CardHeader>
							<CardTitle>Join with invite code</CardTitle>
							<CardDescription>
								Have an invite code? Enter it below to join a company.
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
							<div className="min-w-0 flex-1 space-y-2">
								<Label htmlFor="join-code">Invite code</Label>
								<Input
									id="join-code"
									value={joinCode}
									onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
									placeholder="e.g. ABC123"
								/>
							</div>
							<Button
								onClick={handleAcceptInvite}
								disabled={!joinCode.trim() || joining}
							>
								{joining ? "Joining…" : "Join"}
							</Button>
						</CardContent>
					</Card>
				</>
			) : isPending ? (
				<PendingApprovalCard companyName={data.company.name} />
			) : (
				<>
					{data.isAdmin && data.company && (
						<Card className="min-w-0">
							<CardHeader>
								<CardTitle>Company name</CardTitle>
								<CardDescription>
									Only admins can change the company name.
								</CardDescription>
							</CardHeader>
							<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
								<div className="min-w-0 flex-1 space-y-2">
									<Label htmlFor="company-name">Name</Label>
									<Input
										id="company-name"
										value={editCompanyName || data.company.name}
										onChange={(e) => setEditCompanyName(e.target.value)}
										placeholder="Company name"
									/>
								</div>
								<Button
									onClick={handleUpdateCompanyName}
									disabled={
										updatingName ||
										(editCompanyName.trim() || data.company.name) ===
											data.company.name
									}
								>
									{updatingName ? "Saving…" : "Save"}
								</Button>
							</CardContent>
						</Card>
					)}
					<SubCompanyInvitesCard
						company={data.company}
						myMembership={myMembership}
						isAdmin={data.isAdmin}
						invites={data.invites}
						invitedEmail={invitedEmail}
						setInvitedEmail={setInvitedEmail}
						inviteRole={inviteRole}
						setInviteRole={setInviteRole}
						onCreateInvite={handleCreateInvite}
						onCancelInvite={handleCancelInvite}
						copyText={copyText}
					/>
					<SubCompanyMembersCard
						members={data.members}
						isAdmin={data.isAdmin}
						onApprove={data.approveMember}
						onRevoke={(id) => {
							const m = data.members.find((x) => x.id === id);
							setRevokeTarget({
								id,
								name: m?.profile?.full_name ?? "this member",
							});
						}}
					/>

					<AlertDialog
						open={!!revokeTarget}
						onOpenChange={(open) => !open && setRevokeTarget(null)}
					>
						<AlertDialogContent>
							<AlertDialogHeader>
								<AlertDialogTitle>Revoke access?</AlertDialogTitle>
								<AlertDialogDescription>
									Are you sure you want to revoke access for{" "}
									<span className="font-medium text-foreground">
										{revokeTarget?.name}
									</span>
									? They will no longer be able to access this company.
								</AlertDialogDescription>
							</AlertDialogHeader>
							<AlertDialogFooter>
								<AlertDialogCancel>Cancel</AlertDialogCancel>
								<AlertDialogAction
									onClick={handleConfirmRevoke}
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

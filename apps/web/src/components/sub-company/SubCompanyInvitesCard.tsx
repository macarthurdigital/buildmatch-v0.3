"use client";

import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import type {
	SubCompany,
	SubCompanyInvite,
	SubCompanyMembership,
	SubCompanyRole,
} from "@/lib/types";
import { SubCompanyInviteListItem } from "./SubCompanyInviteListItem";

const ROLE_LABELS: Record<SubCompanyRole, string> = {
	admin: "Admin",
	foreman: "Foreman",
	other: "Other",
};

interface SubCompanyInvitesCardProps {
	company: SubCompany;
	myMembership: (SubCompanyMembership & {
		profile?: { id: string; full_name: string; email: string } | null;
	}) | null;
	isAdmin: boolean;
	invites: (SubCompanyInvite & { invite_code?: string })[];
	invitedEmail: string;
	setInvitedEmail: (value: string) => void;
	inviteRole: SubCompanyRole;
	setInviteRole: (value: SubCompanyRole) => void;
	onCreateInvite: () => void;
	onCancelInvite: (inviteId: string) => void;
	copyText: (text: string, successMsg: string) => void;
}

export function SubCompanyInvitesCard({
	company,
	myMembership,
	isAdmin,
	invites,
	invitedEmail,
	setInvitedEmail,
	inviteRole,
	setInviteRole,
	onCreateInvite,
	onCancelInvite,
	copyText,
}: SubCompanyInvitesCardProps) {
	const pendingInvites = invites.filter((i) => i.status === "pending");
	const inviteLinkBase =
		typeof window !== "undefined"
			? `${window.location.origin}/subcontractor/company`
			: "";

	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle className="wrap-break-word">{company.name}</CardTitle>
				<CardDescription>
					Your role:{" "}
					<span className="font-medium text-foreground">
						{myMembership ? ROLE_LABELS[myMembership.role] : ""}
					</span>
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
					<div className="min-w-0 flex-1 space-y-2">
						<Label htmlFor="sub-invite-email">Invite a team member</Label>
						<Input
							id="sub-invite-email"
							placeholder="team.member@company.com"
							value={invitedEmail}
							onChange={(e) => setInvitedEmail(e.target.value)}
							disabled={!isAdmin}
							className="w-full"
						/>
						{!isAdmin && (
							<p className="text-muted-foreground text-xs">
								Only company admins can create invites.
							</p>
						)}
					</div>
					<div className="space-y-2 sm:w-48">
						<Label htmlFor="sub-invite-role">Role</Label>
						<Select
							value={inviteRole}
							onValueChange={(v) => setInviteRole(v as SubCompanyRole)}
							disabled={!isAdmin}
						>
							<SelectTrigger id="sub-invite-role">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="admin">Admin</SelectItem>
								<SelectItem value="foreman">Foreman</SelectItem>
								<SelectItem value="other">Other</SelectItem>
							</SelectContent>
						</Select>
					</div>
					<Button
						onClick={onCreateInvite}
						disabled={!isAdmin}
						className="w-full gap-2 sm:w-auto sm:min-w-[140px]"
					>
						<UserPlus className="h-4 w-4 shrink-0" />
						<span>Create Invite</span>
					</Button>
				</div>

				{isAdmin && pendingInvites.length > 0 && (
					<div className="space-y-3">
						<h3 className="font-semibold text-sm">Pending Invites</h3>
						<div className="space-y-2">
							{pendingInvites.map((inv) => {
								const inviteLink = inviteLinkBase
									? `${inviteLinkBase}?code=${encodeURIComponent(inv.invite_code ?? "")}`
									: "";
								const claimLink =
									typeof window !== "undefined" && inv.claim_token
										? `${window.location.origin}/join-sub-company?token=${inv.claim_token}`
										: "";
								return (
									<SubCompanyInviteListItem
										key={inv.id}
										invite={inv}
										inviteLink={inviteLink}
										claimLink={claimLink}
										onCopyCode={(code) => copyText(code, "Invite code copied")}
										onCopyLink={(link) => copyText(link, "Invite link copied")}
										onCopyClaimLink={(link) =>
											copyText(link, "Signup link copied")
										}
										onCancel={() => onCancelInvite(inv.id)}
									/>
								);
							})}
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

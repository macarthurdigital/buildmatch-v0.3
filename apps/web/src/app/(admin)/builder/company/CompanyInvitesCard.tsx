import { Loader2, UserPlus } from "lucide-react";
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
import type { Company, CompanyRole, InviteRow, MembershipRow } from "./types";
import { COMPANY_ROLE_LABELS } from "./types";
import { InviteListItem } from "./InviteListItem";

interface CompanyInvitesCardProps {
	company: Company;
	myMembership: MembershipRow | null;
	isAdmin: boolean;
	creatingInvite?: boolean;
	invites: InviteRow[];
	invitedEmail: string;
	setInvitedEmail: (value: string) => void;
	inviteRole: CompanyRole;
	setInviteRole: (value: CompanyRole) => void;
	onCreateInvite: () => void;
	onCancelInvite: (inviteId: string) => void;
	copyText: (text: string, successMsg: string) => void;
}

export function CompanyInvitesCard({
	company,
	myMembership,
	isAdmin,
	creatingInvite = false,
	invites,
	invitedEmail,
	setInvitedEmail,
	inviteRole,
	setInviteRole,
	onCreateInvite,
	onCancelInvite,
	copyText,
}: CompanyInvitesCardProps) {
	const pendingInvites = invites.filter((i) => i.status === "pending");

	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle className="break-words">{company.name}</CardTitle>
				<CardDescription>
					Your role:{" "}
					<span className="font-medium text-foreground">
						{myMembership?.role
							? COMPANY_ROLE_LABELS[myMembership.role]
							: ""}
					</span>
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
					<div className="min-w-0 flex-1 space-y-2">
						<Label htmlFor="inviteEmail">Invite a team member</Label>
						<Input
							id="inviteEmail"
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
						<Label htmlFor="inviteRole">Role</Label>
						<Select
							value={inviteRole}
							onValueChange={(v) => setInviteRole(v as CompanyRole)}
							disabled={!isAdmin}
						>
							<SelectTrigger id="inviteRole">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="admin">Company Admin</SelectItem>
								<SelectItem value="site_manager">Site Manager</SelectItem>
								<SelectItem value="other">Other</SelectItem>
							</SelectContent>
						</Select>
					</div>
					<Button
						onClick={onCreateInvite}
						disabled={!isAdmin || creatingInvite}
						className="w-full gap-2 sm:w-auto sm:min-w-[140px]"
					>
						{creatingInvite ? (
							<Loader2 className="h-4 w-4 shrink-0 animate-spin" />
						) : (
							<UserPlus className="h-4 w-4 shrink-0" />
						)}
						<span>{creatingInvite ? "Creating…" : "Create Invite"}</span>
					</Button>
				</div>

				{isAdmin && pendingInvites.length > 0 && (
					<div className="space-y-3">
						<h3 className="font-semibold text-sm">Pending Invites</h3>
						<div className="space-y-2">
							{pendingInvites.map((inv) => {
								const inviteLink =
									typeof window !== "undefined"
										? `${window.location.origin}/builder/company/join?code=${encodeURIComponent(inv.invite_code)}`
										: "";
								return (
									<InviteListItem
										key={inv.id}
										invite={inv}
										inviteLink={inviteLink}
										onCopyCode={(code) => copyText(code, "Invite code copied")}
										onCopyLink={(link) => copyText(link, "Invite link copied")}
										onCopyClaimLink={
											inv.claim_token
												? (link) =>
														copyText(link, "Direct signup link copied")
												: undefined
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

"use client";

import { Copy, Link as LinkIcon, UserPlus } from "lucide-react";
import { memo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SubCompanyInvite, SubCompanyRole } from "@/lib/types";

const ROLE_LABELS: Record<SubCompanyRole, string> = {
	admin: "Admin",
	foreman: "Foreman",
	other: "Other",
};

interface SubCompanyInviteListItemProps {
	invite: SubCompanyInvite & { invite_code?: string };
	inviteLink: string;
	claimLink: string;
	onCopyCode: (code: string) => void;
	onCopyLink: (link: string) => void;
	onCopyClaimLink: (link: string) => void;
	onCancel: () => void;
}

export const SubCompanyInviteListItem = memo(
	function SubCompanyInviteListItem({
		invite,
		inviteLink,
		claimLink,
		onCopyCode,
		onCopyLink,
		onCopyClaimLink,
		onCancel,
	}: SubCompanyInviteListItemProps) {
		const code = invite.invite_code ?? "";
		return (
			<div className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="min-w-0 flex-1 space-y-1">
					<div className="flex min-w-0 flex-wrap items-center gap-2">
						<span className="min-w-0 truncate font-medium text-foreground text-sm">
							{invite.invited_email}
						</span>
						<Badge variant="secondary" className="shrink-0">
							{ROLE_LABELS[invite.role as SubCompanyRole] ?? invite.role}
						</Badge>
						<Badge variant="outline" className="shrink-0 capitalize">
							{invite.status}
						</Badge>
					</div>
					{code && (
						<div className="min-w-0 break-all font-mono text-muted-foreground text-xs">
							Code: <span className="select-all">{code}</span>
						</div>
					)}
				</div>
				<div className="flex shrink-0 flex-wrap gap-2 sm:flex-nowrap">
					{code && (
						<Button
							variant="outline"
							size="sm"
							className="min-h-[44px] flex-1 gap-2 sm:min-h-0 sm:flex-none"
							onClick={() => onCopyCode(code)}
						>
							<Copy className="h-4 w-4 shrink-0" />
							<span className="hidden sm:inline">Code</span>
						</Button>
					)}
					<Button
						variant="outline"
						size="sm"
						className="min-h-[44px] flex-1 gap-2 sm:min-h-0 sm:flex-none"
						onClick={() => onCopyLink(inviteLink)}
					>
						<LinkIcon className="h-4 w-4 shrink-0" />
						<span className="hidden sm:inline">Link</span>
					</Button>
					{invite.claim_token && claimLink && (
						<Button
							variant="default"
							size="sm"
							className="min-h-[44px] gap-2 sm:min-h-0"
							onClick={() => onCopyClaimLink(claimLink)}
						>
							<UserPlus className="h-4 w-4 shrink-0" />
							<span className="hidden sm:inline">Signup Link</span>
						</Button>
					)}
					<Button
						variant="destructive"
						size="sm"
						className="min-h-[44px] sm:min-h-0"
						onClick={onCancel}
					>
						Cancel
					</Button>
				</div>
			</div>
		);
	},
);

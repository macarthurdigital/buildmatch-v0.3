import { Copy, Link as LinkIcon } from "lucide-react";
import { memo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { InviteRow } from "./types";

interface InviteListItemProps {
	invite: InviteRow;
	inviteLink: string;
	onCopyCode: (code: string) => void;
	onCopyLink: (link: string) => void;
}

export const InviteListItem = memo(function InviteListItem({
	invite,
	inviteLink,
	onCopyCode,
	onCopyLink,
}: InviteListItemProps) {
	return (
		<div className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
			<div className="min-w-0 flex-1 space-y-1">
				<div className="flex min-w-0 flex-wrap items-center gap-2">
					<span className="min-w-0 truncate font-medium text-foreground text-sm">
						{invite.invited_email}
					</span>
					<Badge
						variant="secondary"
						className="shrink-0 capitalize"
					>
						{invite.status}
					</Badge>
				</div>
				<div className="min-w-0 break-all font-mono text-muted-foreground text-xs">
					Code: <span className="select-all">{invite.invite_code}</span>
				</div>
			</div>
			<div className="flex shrink-0 flex-wrap gap-2 sm:flex-nowrap">
				<Button
					variant="outline"
					size="sm"
					className="min-h-[44px] flex-1 gap-2 sm:min-h-0 sm:flex-none"
					onClick={() => onCopyCode(invite.invite_code)}
				>
					<Copy className="h-4 w-4 shrink-0" />
					<span className="hidden sm:inline">Code</span>
				</Button>
				<Button
					variant="outline"
					size="sm"
					className="min-h-[44px] flex-1 gap-2 sm:min-h-0 sm:flex-none"
					onClick={() => onCopyLink(inviteLink)}
				>
					<LinkIcon className="h-4 w-4 shrink-0" />
					<span className="hidden sm:inline">Link</span>
				</Button>
			</div>
		</div>
	);
});

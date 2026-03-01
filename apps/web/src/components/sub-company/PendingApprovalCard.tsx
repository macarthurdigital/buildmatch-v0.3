"use client";

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

interface PendingApprovalCardProps {
	companyName: string;
}

export function PendingApprovalCard({ companyName }: PendingApprovalCardProps) {
	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle>Approval pending</CardTitle>
				<CardDescription>
					You&apos;ve joined{" "}
					<span className="font-medium text-foreground">{companyName}</span>. A
					company admin must approve you before you get full access.
				</CardDescription>
			</CardHeader>
			<CardContent className="text-muted-foreground text-sm">
				If you think this is a mistake, ask the admin to resend an invite.
			</CardContent>
		</Card>
	);
}

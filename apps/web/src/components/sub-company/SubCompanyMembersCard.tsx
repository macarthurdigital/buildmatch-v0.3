"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { SubCompanyMembership } from "@/lib/types";

const ROLE_LABELS: Record<string, string> = {
	admin: "Admin",
	foreman: "Foreman",
	other: "Other",
};

interface SubCompanyMembersCardProps {
	members: (SubCompanyMembership & {
		profile?: { id: string; full_name: string; email: string } | null;
	})[];
	isAdmin: boolean;
	onApprove: (membershipId: string) => void;
	onRevoke: (membershipId: string) => void;
}

export function SubCompanyMembersCard({
	members,
	isAdmin,
	onApprove,
	onRevoke,
}: SubCompanyMembersCardProps) {
	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle>Members</CardTitle>
				<CardDescription>
					Admins can approve or revoke access.
				</CardDescription>
			</CardHeader>
			<CardContent className="min-w-0 space-y-4 px-4 sm:px-6 sm:space-y-0 sm:p-0 sm:pt-0">
				<div className="flex flex-col gap-3 sm:hidden">
					{members.map((m) => (
						<div
							key={m.id}
							className="rounded-lg border border-border bg-card p-4 space-y-3"
						>
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div className="min-w-0 flex-1">
									<p className="font-medium text-foreground truncate">
										{m.profile?.full_name ?? "—"}
									</p>
									<p className="text-muted-foreground text-sm truncate">
										{m.profile?.email ?? "—"}
									</p>
								</div>
								<Badge
									variant={
										m.status === "active"
											? "default"
											: m.status === "pending"
												? "secondary"
												: "outline"
									}
									className="capitalize shrink-0"
								>
									{m.status}
								</Badge>
							</div>
							<p className="text-muted-foreground text-xs">
								{ROLE_LABELS[m.role] ?? m.role}
							</p>
							{isAdmin && m.status !== "revoked" && (
								<div className="flex flex-wrap gap-2 pt-1">
									{m.status === "pending" && (
										<Button
											size="sm"
											className="flex-1 sm:flex-none"
											onClick={() => onApprove(m.id)}
										>
											Approve
										</Button>
									)}
									<Button
										size="sm"
										variant="outline"
										className="flex-1 sm:flex-none"
										onClick={() => onRevoke(m.id)}
									>
										Revoke
									</Button>
								</div>
							)}
						</div>
					))}
				</div>

				<div className="min-w-0 hidden sm:block rounded-md border overflow-x-auto">
					<Table className="w-full table-auto">
						<TableHeader>
							<TableRow>
								<TableHead className="min-w-[100px]">Name</TableHead>
								<TableHead className="min-w-[140px]">Email</TableHead>
								<TableHead>Role</TableHead>
								<TableHead>Status</TableHead>
								<TableHead className="text-right">Actions</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{members.map((m) => (
								<TableRow key={m.id}>
									<TableCell className="font-medium">
										<div className="truncate">
											{m.profile?.full_name ?? "—"}
										</div>
									</TableCell>
									<TableCell className="text-muted-foreground">
										<div className="truncate">{m.profile?.email ?? "—"}</div>
									</TableCell>
									<TableCell className="whitespace-nowrap">
										{ROLE_LABELS[m.role] ?? m.role}
									</TableCell>
									<TableCell className="whitespace-nowrap">
										<Badge
											variant={
												m.status === "active"
													? "default"
													: m.status === "pending"
														? "secondary"
														: "outline"
											}
											className="capitalize"
										>
											{m.status}
										</Badge>
									</TableCell>
									<TableCell className="text-right whitespace-nowrap">
										{isAdmin && m.status !== "revoked" && (
											<div className="flex flex-wrap justify-end gap-2">
												{m.status === "pending" && (
													<Button
														size="sm"
														onClick={() => onApprove(m.id)}
													>
														Approve
													</Button>
												)}
												<Button
													size="sm"
													variant="outline"
													onClick={() => onRevoke(m.id)}
												>
													Revoke
												</Button>
											</div>
										)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			</CardContent>
		</Card>
	);
}

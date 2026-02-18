import { Settings } from "lucide-react";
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
import type { MembershipRow } from "./types";
import { COMPANY_ROLE_LABELS } from "./types";

interface MembersTableCardProps {
	memberships: MembershipRow[];
	isAdmin: boolean;
	onApprove: (membershipId: string) => void;
	onRevoke: (membershipId: string) => void;
	onOpenAccess: (membership: MembershipRow) => void;
}

export function MembersTableCard({
	memberships,
	isAdmin,
	onApprove,
	onRevoke,
	onOpenAccess,
}: MembersTableCardProps) {
	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle>Members</CardTitle>
				<CardDescription>
					Admins can approve or revoke access.
				</CardDescription>
			</CardHeader>
			<CardContent className="min-w-0 space-y-4 px-4 sm:px-6 sm:space-y-0 sm:p-0 sm:pt-0">
				{/* Mobile: card view in a column */}
				<div className="flex flex-col gap-3 sm:hidden">
					{memberships.map((m) => (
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
								{COMPANY_ROLE_LABELS[m.role]}
							</p>
							{isAdmin && m.status !== "revoked" && (
								<div className="flex flex-wrap gap-2 pt-1">
									{isAdmin &&
										(m.role === "site_manager" || m.role === "other") &&
										m.status === "active" && (
											<Button
												size="sm"
												variant="outline"
												className="gap-1 flex-1 sm:flex-none"
												onClick={() => onOpenAccess(m)}
											>
												<Settings className="h-3.5 w-3.5" />
												Access
											</Button>
										)}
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

				{/* Desktop: table */}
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
							{memberships.map((m) => (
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
										{COMPANY_ROLE_LABELS[m.role]}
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
										<div className="flex flex-wrap justify-end gap-2">
											{isAdmin &&
												(m.role === "site_manager" || m.role === "other") &&
												m.status === "active" && (
													<Button
														size="sm"
														variant="outline"
														className="gap-1"
														onClick={() => onOpenAccess(m)}
													>
														<Settings className="h-3.5 w-3.5" />
														Access
													</Button>
												)}
											{isAdmin && m.status === "pending" && (
												<Button
													size="sm"
													onClick={() => onApprove(m.id)}
												>
													Approve
												</Button>
											)}
											{isAdmin && m.status !== "revoked" && (
												<Button
													size="sm"
													variant="outline"
													onClick={() => onRevoke(m.id)}
												>
													Revoke
												</Button>
											)}
										</div>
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

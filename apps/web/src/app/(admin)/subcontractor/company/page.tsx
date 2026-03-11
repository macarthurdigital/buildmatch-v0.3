"use client";
import { Copy, Link as LinkIcon, Settings, UserPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ForemanPermissionsDialog } from "@/components/company/ForemanPermissionsDialog";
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
import { Badge } from "@/components/ui/badge";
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
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL =
	(typeof process !== "undefined" && process.env.NEXT_PUBLIC_SUPABASE_URL) ||
	"";

type MembershipStatus = "pending" | "active" | "revoked";
type CompanyRole = "admin" | "foreman" | "other";

interface Company {
	id: string;
	name: string;
	owner_profile_id: string;
}

interface MembershipRow {
	id: string;
	company_id: string;
	profile_id: string;
	role: CompanyRole;
	status: MembershipStatus;
	created_at: string;
	permissions?: Record<string, boolean>;
	profile?: { full_name: string; email: string } | null;
}

interface InviteRow {
	id: string;
	company_id: string;
	invited_email: string;
	invite_code: string;
	role: CompanyRole;
	status: "pending" | "accepted" | "revoked" | "expired";
	expires_at: string;
	created_at: string;
	claim_token?: string;
}

export default function SubcontractorCompanyPage() {
	const { profile } = useAuth();
	const { toast } = useToast();
	const [loading, setLoading] = useState(true);
	const [company, setCompany] = useState<Company | null>(null);
	const [myMembership, setMyMembership] = useState<MembershipRow | null>(null);
	const [memberships, setMemberships] = useState<MembershipRow[]>([]);
	const [invites, setInvites] = useState<InviteRow[]>([]);

	const [companyName, setCompanyName] = useState("");
	const [invitedEmail, setInvitedEmail] = useState("");
	const [inviteRole, setInviteRole] = useState<CompanyRole>("foreman");
	const [permissionsDialogOpen, setPermissionsDialogOpen] = useState(false);
	const [selectedMembership, setSelectedMembership] =
		useState<MembershipRow | null>(null);

	const isAdmin = useMemo(
		() => myMembership?.role === "admin" && myMembership?.status === "active",
		[myMembership],
	);

	useEffect(() => {
		if (!profile) return;
		loadCompany();
	}, [profile?.id]);

	const loadCompany = async () => {
		if (!profile) return;
		setLoading(true);
		try {
			const { data: myMembershipData, error: membershipError } = await supabase
				.from("sub_company_memberships")
				.select("*, profile:profiles(full_name,email)")
				.eq("profile_id", profile.id)
				.in("status", ["pending", "active"])
				.order("created_at", { ascending: true })
				.limit(1)
				.maybeSingle();

			if (membershipError) throw membershipError;

			if (!myMembershipData) {
				setCompany(null);
				setMyMembership(null);
				setMemberships([]);
				setInvites([]);
				setCompanyName(profile.company_name || "");
				return;
			}

			const m = myMembershipData as unknown as MembershipRow;
			setMyMembership(m);

			const { data: companyData, error: companyError } = await supabase
				.from("sub_companies")
				.select("*")
				.eq("id", m.company_id)
				.maybeSingle();

			if (companyError) throw companyError;
			setCompany((companyData as Company) ?? null);

			const { data: membershipsData, error: membershipsError } = await supabase
				.from("sub_company_memberships")
				.select("*, profile:profiles(full_name,email)")
				.eq("company_id", m.company_id)
				.order("created_at", { ascending: true });

			if (membershipsError) throw membershipsError;
			setMemberships((membershipsData as MembershipRow[]) ?? []);

			const { data: invitesData } = await supabase
				.from("sub_company_invites")
				.select("*")
				.eq("company_id", m.company_id)
				.order("created_at", { ascending: false });

			setInvites((invitesData as InviteRow[]) ?? []);
		} catch (e: unknown) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Failed to load company",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const handleCreateCompany = async () => {
		if (!companyName.trim()) {
			toast({
				title: "Company name required",
				variant: "destructive",
			});
			return;
		}
		try {
			const { error } = await supabase.rpc("create_sub_company", {
				p_name: companyName.trim(),
			});
			if (error) throw error;
			toast({ title: "Company created" });
			await loadCompany();
		} catch (e: unknown) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Unknown error",
				variant: "destructive",
			});
		}
	};

	const handleCreateInvite = async () => {
		if (!company?.id) return;
		if (!invitedEmail.trim()) {
			toast({
				title: "Email required",
				variant: "destructive",
			});
			return;
		}
		try {
			const { data, error } = await supabase.rpc("create_sub_company_invite", {
				p_company_id: company.id,
				p_invited_email: invitedEmail.trim(),
				p_role: inviteRole,
			});

			if (error) throw error;

			const inviteData = data as InviteRow;
			const claimLink = `${typeof window !== "undefined" ? window.location.origin : ""}/join-sub-company?token=${inviteData.claim_token ?? ""}`;

			try {
				const { data: sessionData } = await supabase.auth.getSession();
				await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${sessionData.session?.access_token}`,
					},
					body: JSON.stringify({
						type: "company_invite",
						email: invitedEmail.trim(),
						name: profile?.full_name || "Your company admin",
						companyName: company.name,
						inviteLink: claimLink,
					}),
				});
				toast({
					title: "Invite sent",
					description: `Invitation email sent to ${invitedEmail.trim()}.`,
				});
			} catch {
				toast({
					title: "Invite created",
					description:
						"Email delivery failed, but you can share the signup link manually.",
				});
			}

			setInvitedEmail("");
			await loadCompany();
		} catch (e: unknown) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Unknown error",
				variant: "destructive",
			});
		}
	};

	const copyText = async (text: string, successMsg: string) => {
		try {
			await navigator.clipboard.writeText(text);
			toast({ title: "Copied", description: successMsg });
		} catch {
			toast({ title: "Copy failed", variant: "destructive" });
		}
	};

	const approveMember = async (membershipId: string) => {
		try {
			const { data, error } = await supabase.rpc(
				"approve_sub_company_membership",
				{ p_membership_id: membershipId },
			);
			if (error) throw error;
			const result = data as { success?: boolean; error?: string } | null;
			if (result?.success === false) throw new Error(result?.error);
			toast({ title: "Approved" });
			await loadCompany();
		} catch (e: unknown) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Unknown error",
				variant: "destructive",
			});
		}
	};

	const [revokeTarget, setRevokeTarget] = useState<{
		id: string;
		name: string;
	} | null>(null);

	const confirmRevoke = async () => {
		if (!revokeTarget) return;
		try {
			const { data, error } = await supabase.rpc(
				"revoke_sub_company_membership",
				{ p_membership_id: revokeTarget.id },
			);
			if (error) throw error;
			const result = data as { success?: boolean; error?: string } | null;
			if (result?.success === false) throw new Error(result?.error);
			toast({ title: "Revoked" });
			await loadCompany();
		} catch (e: unknown) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Unknown error",
				variant: "destructive",
			});
		} finally {
			setRevokeTarget(null);
		}
	};

	const roleLabel = (role: string) => {
		if (role === "admin") return "Company Admin";
		if (role === "foreman") return "Foreman";
		return "Other";
	};

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Company</h1>
				<p className="text-muted-foreground">
					Invite foremen and manage team access.
				</p>
			</div>

			{loading ? (
				<Card>
					<CardContent className="py-8 text-muted-foreground text-sm">
						Loading…
					</CardContent>
				</Card>
			) : !company ? (
				<Card>
					<CardHeader>
						<CardTitle>Create your company</CardTitle>
						<CardDescription>
							Set up your company to invite foremen and manage team access.
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="space-y-2">
							<Label htmlFor="companyName">Company name</Label>
							<Input
								id="companyName"
								value={companyName}
								onChange={(e) => setCompanyName(e.target.value)}
							/>
						</div>
						<Button onClick={handleCreateCompany}>Create Company</Button>
					</CardContent>
				</Card>
			) : myMembership?.status === "pending" ? (
				<Card>
					<CardHeader>
						<CardTitle>Approval pending</CardTitle>
						<CardDescription>
							You&apos;ve joined{" "}
							<span className="font-medium text-foreground">
								{company.name}
							</span>
							. A company admin must approve you.
						</CardDescription>
					</CardHeader>
				</Card>
			) : (
				<>
					<Card>
						<CardHeader>
							<CardTitle>{company.name}</CardTitle>
							<CardDescription>
								Your role:{" "}
								<span className="font-medium text-foreground">
									{roleLabel(myMembership?.role || "")}
								</span>
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
								<div className="flex-1 space-y-2">
									<Label htmlFor="inviteEmail">Invite a team member</Label>
									<Input
										id="inviteEmail"
										placeholder="foreman@company.com"
										value={invitedEmail}
										onChange={(e) => setInvitedEmail(e.target.value)}
										disabled={!isAdmin}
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
											<SelectItem value="foreman">Foreman</SelectItem>
											<SelectItem value="other">Other</SelectItem>
										</SelectContent>
									</Select>
								</div>
								<Button
									onClick={handleCreateInvite}
									disabled={!isAdmin}
									className="gap-2"
								>
									<UserPlus className="h-4 w-4" />
									Create Invite
								</Button>
							</div>

							{isAdmin &&
								invites.filter((i) => i.status === "pending").length > 0 && (
									<div className="space-y-3">
										<h3 className="font-semibold text-sm">Pending Invites</h3>
										<div className="space-y-2">
											{invites
												.filter((i) => i.status === "pending")
												.map((inv) => {
													const inviteLink = `${typeof window !== "undefined" ? window.location.origin : ""}/subcontractor/company/join?code=${encodeURIComponent(inv.invite_code)}`;
													const claimLink = `${typeof window !== "undefined" ? window.location.origin : ""}/join-sub-company?token=${inv.claim_token ?? ""}`;
													return (
														<div
															key={inv.id}
															className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
														>
															<div className="space-y-1">
																<div className="flex items-center gap-2">
																	<span className="font-medium text-foreground text-sm">
																		{inv.invited_email}
																	</span>
																	<Badge
																		variant="secondary"
																		className="capitalize"
																	>
																		{roleLabel(inv.role)}
																	</Badge>
																</div>
																<div className="font-mono text-muted-foreground text-xs">
																	Code: {inv.invite_code}
																</div>
															</div>
															<div className="flex gap-2">
																<Button
																	variant="outline"
																	size="sm"
																	className="gap-2"
																	onClick={() =>
																		copyText(
																			inv.invite_code,
																			"Invite code copied",
																		)
																	}
																>
																	<Copy className="h-4 w-4" /> Code
																</Button>
																<Button
																	variant="outline"
																	size="sm"
																	className="gap-2"
																	onClick={() =>
																		copyText(inviteLink, "Invite link copied")
																	}
																>
																	<LinkIcon className="h-4 w-4" /> Link
																</Button>
																{inv.claim_token && (
																	<Button
																		variant="default"
																		size="sm"
																		className="gap-2"
																		onClick={() =>
																			copyText(
																				claimLink,
																				"Direct signup link copied",
																			)
																		}
																	>
																		<UserPlus className="h-4 w-4" /> Signup Link
																	</Button>
																)}
																<Button
																	variant="destructive"
																	size="sm"
																	onClick={async () => {
																		try {
																			const { error } = await supabase
																				.from("sub_company_invites")
																				.update({
																					status: "revoked",
																					revoked_at: new Date().toISOString(),
																					revoked_by_profile_id: profile!.id,
																				})
																				.eq("id", inv.id);
																			if (error) throw error;
																			toast({
																				title: "Invite cancelled",
																			});
																			await loadCompany();
																		} catch (e: unknown) {
																			toast({
																				title: "Error",
																				description:
																					e instanceof Error
																						? e.message
																						: "Unknown error",
																				variant: "destructive",
																			});
																		}
																	}}
																>
																	Cancel
																</Button>
															</div>
														</div>
													);
												})}
										</div>
									</div>
								)}
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle>Members</CardTitle>
							<CardDescription>
								Admins can approve or revoke access.
							</CardDescription>
							<div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
								<p className="text-muted-foreground text-sm">
									<span className="font-medium text-foreground">Tip:</span> Use
									the <Settings className="mx-0.5 inline h-3.5 w-3.5" />{" "}
									<span className="font-medium">Access</span> button next to
									each member to control what they can see and do — including
									which jobs they&apos;re assigned to, which tabs are visible,
									and whether they can manage invoices or edit profile details.
								</p>
							</div>
						</CardHeader>
						<CardContent>
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Name</TableHead>
										<TableHead>Email</TableHead>
										<TableHead>Role</TableHead>
										<TableHead>Status</TableHead>
										<TableHead className="text-right">Actions</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{memberships.map((m) => (
										<TableRow key={m.id}>
											<TableCell className="font-medium">
												{m.profile?.full_name ?? "—"}
											</TableCell>
											<TableCell className="text-muted-foreground">
												{m.profile?.email ?? "—"}
											</TableCell>
											<TableCell className="capitalize">
												{roleLabel(m.role)}
											</TableCell>
											<TableCell>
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
											<TableCell className="text-right">
												<div className="flex justify-end gap-2">
													{isAdmin &&
														(m.role === "foreman" || m.role === "other") &&
														m.status === "active" && (
															<Button
																size="sm"
																variant="outline"
																className="gap-1"
																onClick={() => {
																	setSelectedMembership(m);
																	setPermissionsDialogOpen(true);
																}}
															>
																<Settings className="h-3.5 w-3.5" /> Access
															</Button>
														)}
													{isAdmin && m.status === "pending" && (
														<Button
															size="sm"
															onClick={() => approveMember(m.id)}
														>
															Approve
														</Button>
													)}
													{isAdmin && m.status !== "revoked" && (
														<Button
															size="sm"
															variant="outline"
															onClick={() =>
																setRevokeTarget({
																	id: m.id,
																	name: m.profile?.full_name || "this member",
																})
															}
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
						</CardContent>
					</Card>
				</>
			)}

			<ForemanPermissionsDialog
				open={permissionsDialogOpen}
				onOpenChange={setPermissionsDialogOpen}
				membership={selectedMembership}
				companyId={company?.id ?? ""}
				onSaved={loadCompany}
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
							?
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							onClick={confirmRevoke}
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
						>
							Revoke Access
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

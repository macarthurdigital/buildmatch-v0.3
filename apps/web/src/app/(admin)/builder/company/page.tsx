"use client";
import { Copy, Link as LinkIcon, UserPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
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
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

type MembershipStatus = "pending" | "active" | "revoked";
type CompanyRole = "admin" | "site_manager";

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
}

export default function BuilderCompanyPage() {
	const { profile } = useAuth();
	const [loading, setLoading] = useState(true);
	const [company, setCompany] = useState<Company | null>(null);
	const [myMembership, setMyMembership] = useState<MembershipRow | null>(null);
	const [memberships, setMemberships] = useState<MembershipRow[]>([]);
	const [invites, setInvites] = useState<InviteRow[]>([]);

	const [companyName, setCompanyName] = useState("");
	const [invitedEmail, setInvitedEmail] = useState("");

	const isAdmin = useMemo(
		() => myMembership?.role === "admin" && myMembership?.status === "active",
		[myMembership],
	);

	useEffect(() => {
		if (!profile) return;
		loadCompany();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [profile?.id]);

	const loadCompany = async () => {
		if (!profile) return;
		setLoading(true);
		try {
			const { data: myMembershipData, error: membershipError } = await supabase
				.from("builder_company_memberships")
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

			const m = myMembershipData as any as MembershipRow;
			setMyMembership(m);

			const { data: companyData, error: companyError } = await supabase
				.from("builder_companies")
				.select("*")
				.eq("id", m.company_id)
				.maybeSingle();

			if (companyError) throw companyError;
			setCompany((companyData as any) ?? null);

			// Members
			const { data: membershipsData, error: membershipsError } = await supabase
				.from("builder_company_memberships")
				.select("*, profile:profiles(full_name,email)")
				.eq("company_id", m.company_id)
				.order("created_at", { ascending: true });

			if (membershipsError) throw membershipsError;
			setMemberships((membershipsData as any) ?? []);

			// Invites (admins only per RLS)
			const { data: invitesData } = await supabase
				.from("builder_company_invites")
				.select("*")
				.eq("company_id", m.company_id)
				.order("created_at", { ascending: false });

			setInvites((invitesData as any) ?? []);
		} catch (e: any) {
			toast({
				title: "Error",
				description: e.message ?? "Failed to load company",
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
				description: "Please enter your company name.",
				variant: "destructive",
			});
			return;
		}
		try {
			const { data, error } = await supabase.rpc("create_builder_company", {
				p_name: companyName.trim(),
			});
			if (error) throw error;
			if (!data) throw new Error("Failed to create company");
			toast({
				title: "Company created",
				description: "Your company has been created.",
			});
			await loadCompany();
		} catch (e: any) {
			toast({
				title: "Error",
				description: e.message ?? "Failed to create company",
				variant: "destructive",
			});
		}
	};

	const handleCreateInvite = async () => {
		if (!company?.id) return;
		if (!invitedEmail.trim()) {
			toast({
				title: "Email required",
				description: "Enter an email to invite.",
				variant: "destructive",
			});
			return;
		}
		try {
			const { data, error } = await supabase.rpc(
				"create_builder_company_invite",
				{
					p_company_id: company.id,
					p_invited_email: invitedEmail.trim(),
					p_role: "site_manager",
				},
			);

			if (error) throw error;
			toast({
				title: "Invite created",
				description: "Share the invite link with your site manager.",
			});
			setInvitedEmail("");
			await loadCompany();
			return data;
		} catch (e: any) {
			toast({
				title: "Error",
				description: e.message ?? "Failed to create invite",
				variant: "destructive",
			});
		}
	};

	const copyText = async (text: string, successMsg: string) => {
		try {
			await navigator.clipboard.writeText(text);
			toast({ title: "Copied", description: successMsg });
		} catch {
			toast({
				title: "Copy failed",
				description: "Please copy manually.",
				variant: "destructive",
			});
		}
	};

	const approveMember = async (membershipId: string) => {
		try {
			const { data, error } = await supabase.rpc(
				"approve_builder_company_membership",
				{ p_membership_id: membershipId },
			);
			if (error) throw error;
			if (data && (data as any).success === false)
				throw new Error((data as any).error);
			toast({ title: "Approved", description: "Member approved." });
			await loadCompany();
		} catch (e: any) {
			toast({
				title: "Error",
				description: e.message ?? "Failed to approve member",
				variant: "destructive",
			});
		}
	};

	const revokeMember = async (membershipId: string) => {
		try {
			const { data, error } = await supabase.rpc(
				"revoke_builder_company_membership",
				{ p_membership_id: membershipId },
			);
			if (error) throw error;
			if (data && (data as any).success === false)
				throw new Error((data as any).error);
			toast({ title: "Revoked", description: "Access revoked." });
			await loadCompany();
		} catch (e: any) {
			toast({
				title: "Error",
				description: e.message ?? "Failed to revoke member",
				variant: "destructive",
			});
		}
	};

	return (
		<div className="min-w-0 space-y-6 ">
				<PageHeader
					title="Company"
					description="Invite site managers and approve access to your company."
				/>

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
								Step 1: set up a company admin account. You can invite site
								managers after this.
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-4 ">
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
								You’ve joined{" "}
								<span className="font-medium text-foreground">
									{company.name}
								</span>
								. A company admin must approve you before you get access.
							</CardDescription>
						</CardHeader>
						<CardContent className="text-muted-foreground text-sm">
							If you think this is a mistake, ask the admin to resend an invite.
						</CardContent>
					</Card>
				) : (
					<>
						<Card className="">
							<CardHeader>
								<CardTitle>{company.name}</CardTitle>
								<CardDescription>
									Your role:{" "}
									<span className="font-medium text-foreground">
										{myMembership?.role.replace("_", " ")}
									</span>
								</CardDescription>
							</CardHeader>
							<CardContent className="space-y-4">
								<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
									<div className="min-w-0 flex-1 space-y-2">
										<Label htmlFor="inviteEmail">Invite a site manager</Label>
										<Input
											id="inviteEmail"
											placeholder="site.manager@company.com"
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
									<Button
										onClick={handleCreateInvite}
										disabled={!isAdmin}
										className="w-full gap-2 sm:w-auto sm:min-w-[140px]"
									>
										<UserPlus className="h-4 w-4 shrink-0" />
										<span>Create Invite</span>
									</Button>
								</div>

								{isAdmin && invites.length > 0 && (
									<div className="space-y-3">
										<h3 className="font-semibold text-sm">Invites</h3>
										<div className="space-y-2">
											{invites.slice(0, 5).map((inv) => {
												const inviteLink = typeof window !== 'undefined' 
													? `${window.location.origin}/builder/company/join?code=${encodeURIComponent(inv.invite_code)}`
													: '';
												return (
													<div
														key={inv.id}
														className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
													>
														<div className="min-w-0 flex-1 space-y-1">
															<div className="flex min-w-0 flex-wrap items-center gap-2">
																<span className="min-w-0 truncate font-medium text-foreground text-sm">
																	{inv.invited_email}
																</span>
																<Badge
																	variant="secondary"
																	className="shrink-0 capitalize"
																>
																	{inv.status}
																</Badge>
															</div>
															<div className="min-w-0 break-all font-mono text-muted-foreground text-xs">
																Code: <span className="select-all">{inv.invite_code}</span>
															</div>
														</div>
														<div className="flex shrink-0 flex-wrap gap-2 sm:flex-nowrap">
															<Button
																variant="outline"
																size="sm"
																className="min-h-[44px] flex-1 gap-2 sm:min-h-0 sm:flex-none"
																onClick={() =>
																	copyText(
																		inv.invite_code,
																		"Invite code copied",
																	)
																}
															>
																<Copy className="h-4 w-4 shrink-0" /> 
																<span className="hidden sm:inline">Code</span>
															</Button>
															<Button
																variant="outline"
																size="sm"
																className="min-h-[44px] flex-1 gap-2 sm:min-h-0 sm:flex-none"
																onClick={() =>
																	copyText(inviteLink, "Invite link copied")
																}
															>
																<LinkIcon className="h-4 w-4 shrink-0" /> 
																<span className="hidden sm:inline">Link</span>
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
							</CardHeader>
							<CardContent>
								<div className="overflow-x-auto rounded-md border">
									<Table className="min-w-[600px]">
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
													<TableCell className="min-w-[120px] font-medium">
														<div className="truncate">{m.profile?.full_name ?? "—"}</div>
													</TableCell>
													<TableCell className="min-w-[180px] text-muted-foreground">
														<div className="truncate">{m.profile?.email ?? "—"}</div>
													</TableCell>
													<TableCell className="capitalize">
														{m.role.replace("_", " ")}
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
														<div className="flex flex-wrap justify-end gap-2">
															{isAdmin && m.status === "pending" && (
																<Button
																	size="sm"
																	className="min-h-[44px] min-w-[80px] sm:min-h-0 sm:min-w-0"
																	onClick={() => approveMember(m.id)}
																>
																	Approve
																</Button>
															)}
															{isAdmin && m.status !== "revoked" && (
																<Button
																	size="sm"
																	variant="outline"
																	className="min-h-[44px] min-w-[80px] sm:min-h-0 sm:min-w-0"
																	onClick={() => revokeMember(m.id)}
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
					</>
				)}
			</div>
	);
}

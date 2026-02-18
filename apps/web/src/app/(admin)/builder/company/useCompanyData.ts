import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type {
	Company,
	CompanyRole,
	InviteRow,
	MembershipRow,
} from "./types";

type BuilderCompanyRole = Database["public"]["Enums"]["builder_company_role"];

export function useCompanyData() {
	const { profile } = useAuth();
	const [loading, setLoading] = useState(true);
	const [company, setCompany] = useState<Company | null>(null);
	const [myMembership, setMyMembership] = useState<MembershipRow | null>(null);
	const [memberships, setMemberships] = useState<MembershipRow[]>([]);
	const [invites, setInvites] = useState<InviteRow[]>([]);

	const [companyName, setCompanyName] = useState("");
	const [invitedEmail, setInvitedEmail] = useState("");
	const [inviteRole, setInviteRole] = useState<CompanyRole>("site_manager");
	const [revokeTarget, setRevokeTarget] = useState<{
		id: string;
		name: string;
	} | null>(null);
	const [permissionsDialogOpen, setPermissionsDialogOpen] = useState(false);
	const [selectedMembership, setSelectedMembership] =
		useState<MembershipRow | null>(null);

	const isAdmin = useMemo(
		() => myMembership?.role === "admin" && myMembership?.status === "active",
		[myMembership],
	);

	const loadCompany = useCallback(async () => {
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
				setLoading(false);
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
	}, [profile]);

	useEffect(() => {
		if (!profile) return;
		loadCompany();
	}, [profile?.id, loadCompany]);

	const handleCreateCompany = useCallback(async () => {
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
	}, [companyName, loadCompany]);

	const handleCreateInvite = useCallback(async () => {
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
					p_role: inviteRole as BuilderCompanyRole,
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
	}, [company?.id, invitedEmail, inviteRole, loadCompany]);

	const handleCancelInvite = useCallback(
		async (inviteId: string) => {
			if (!profile?.id) return;
			try {
				const { error } = await supabase
					.from("builder_company_invites")
					.update({
						status: "revoked",
						revoked_at: new Date().toISOString(),
						revoked_by_profile_id: profile.id,
					})
					.eq("id", inviteId);
				if (error) throw error;
				toast({
					title: "Invite cancelled",
					description: "The invite has been cancelled.",
				});
				await loadCompany();
			} catch (e: unknown) {
				toast({
					title: "Error",
					description:
						e instanceof Error ? e.message : "Failed to cancel invite",
					variant: "destructive",
				});
			}
		},
		[profile?.id, loadCompany],
	);

	const copyText = useCallback(async (text: string, successMsg: string) => {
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
	}, []);

	const approveMember = useCallback(async (membershipId: string) => {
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
	}, [loadCompany]);

	const confirmRevoke = useCallback(async () => {
		if (!revokeTarget) return;
		try {
			const { data, error } = await supabase.rpc(
				"revoke_builder_company_membership",
				{ p_membership_id: revokeTarget.id },
			);
			if (error) throw error;
			if (data && (data as any).success === false)
				throw new Error((data as any).error);
			toast({ title: "Revoked", description: "Access revoked." });
			setRevokeTarget(null);
			await loadCompany();
		} catch (e: unknown) {
			toast({
				title: "Error",
				description:
					e instanceof Error ? e.message : "Failed to revoke member",
				variant: "destructive",
			});
		} finally {
			setRevokeTarget(null);
		}
	}, [revokeTarget, loadCompany]);

	return {
		loading,
		company,
		myMembership,
		memberships,
		invites,
		isAdmin,
		companyName,
		setCompanyName,
		invitedEmail,
		setInvitedEmail,
		inviteRole,
		setInviteRole,
		loadCompany,
		handleCreateCompany,
		handleCreateInvite,
		handleCancelInvite,
		copyText,
		approveMember,
		revokeTarget,
		setRevokeTarget,
		confirmRevoke,
		permissionsDialogOpen,
		setPermissionsDialogOpen,
		selectedMembership,
		setSelectedMembership,
	};
}

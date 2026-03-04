import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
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
	const [creatingInvite, setCreatingInvite] = useState(false);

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
			toast.error(e.message ?? "Failed to load company");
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
			toast.error("Please enter your company name.");
			return;
		}
		try {
			const { data, error } = await supabase.rpc("create_builder_company", {
				p_name: companyName.trim(),
			});
			if (error) throw error;
			if (!data) throw new Error("Failed to create company");
			toast.success("Your company has been created.");
			await loadCompany();
		} catch (e: any) {
			toast.error(e.message ?? "Failed to create company");
		}
	}, [companyName, loadCompany]);

	const handleCreateInvite = useCallback(async () => {
		if (!company?.id) {
			toast.error("Please create or select a company first.");
			return;
		}
		if (!invitedEmail.trim()) {
			toast.error("Enter an email to invite.");
			return;
		}
		const emailToInvite = invitedEmail.trim();
		setCreatingInvite(true);
		try {
			const { data, error } = await supabase.rpc(
				"create_builder_company_invite",
				{
					p_company_id: company.id,
					p_invited_email: emailToInvite,
					p_role: inviteRole as BuilderCompanyRole,
				},
			);

			if (error) throw error;
			if (!data) throw new Error("Failed to create invite");

			// RPC returns the invite row; id may be at data.id or (array) data[0].id
			const row = Array.isArray(data) ? data[0] : data;
			let inviteId: string | null = (row as { id?: string })?.id ?? null;

			// Fallback: if id missing from RPC response, fetch the pending invite we just created
			if (!inviteId) {
				const { data: invites } = await supabase
					.from("builder_company_invites")
					.select("id")
					.eq("company_id", company.id)
					.eq("invited_email", emailToInvite.toLowerCase())
					.eq("status", "pending")
					.order("created_at", { ascending: false })
					.limit(1);
				inviteId = invites?.[0]?.id ?? null;
			}

			if (inviteId) {
				const { data: sessionData } = await supabase.auth.getSession();
				const token = sessionData?.session?.access_token;
				if (token) {
					const res = await fetch("/api/builder-company/send-invite-email", {
						method: "POST",
						headers: {
							"Content-Type": "application/json",
							Authorization: `Bearer ${token}`,
						},
						body: JSON.stringify({ inviteId }),
					});
					const resBody = await res.json().catch(() => ({}));
					if (res.ok) {
						toast.success(`Invite created and email sent to ${emailToInvite}.`);
					} else {
						const errMsg =
							typeof resBody?.error === "string"
								? resBody.error
								: "Could not send email.";
						toast.error(`Invite created, but ${errMsg}`);
					}
				} else {
					toast.error("Invite created, but no session. Share the invite link manually.");
				}
			} else {
				toast.error("Invite created, but could not find it. Share the link manually.");
			}
			setInvitedEmail("");
			await loadCompany();
			return data;
		} catch (e: any) {
			console.error("[handleCreateInvite] error:", e);
			toast.error(e?.message ?? "Failed to create invite");
		} finally {
			setCreatingInvite(false);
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
				toast.success("The invite has been cancelled.");
				await loadCompany();
			} catch (e: unknown) {
				toast.error(
					e instanceof Error ? e.message : "Failed to cancel invite",
				);
			}
		},
		[profile?.id, loadCompany],
	);

	const copyText = useCallback(async (text: string, successMsg: string) => {
		try {
			await navigator.clipboard.writeText(text);
			toast.success(successMsg);
		} catch {
			toast.error("Please copy manually.");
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
			toast.success("Member approved.");
			await loadCompany();
		} catch (e: any) {
			toast.error(e.message ?? "Failed to approve member");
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
			toast.success("Access revoked.");
			setRevokeTarget(null);
			await loadCompany();
		} catch (e: unknown) {
			toast.error(
				e instanceof Error ? e.message : "Failed to revoke member",
			);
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
		creatingInvite,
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

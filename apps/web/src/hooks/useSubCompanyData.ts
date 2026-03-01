/**
 * Hook for subcontractor company (sub-company) data and actions.
 * All calls go through Next.js API routes with Bearer token auth.
 */

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type {
	SubCompany,
	SubCompanyMembership,
	SubCompanyInvite,
	SubCompanyRole,
} from "@/lib/types";

async function getAuthHeaders(): Promise<HeadersInit> {
	const {
		data: { session },
	} = await supabase.auth.getSession();
	if (!session?.access_token) {
		throw new Error("Not authenticated");
	}
	return {
		Authorization: `Bearer ${session.access_token}`,
		"Content-Type": "application/json",
	};
}

interface SubCompanyDataResponse {
	company: SubCompany;
	members: (SubCompanyMembership & { profile?: { id: string; full_name: string; email: string } | null })[];
	invites: SubCompanyInvite[];
	myMembershipId: string;
}

export function useSubCompanyData() {
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [company, setCompany] = useState<SubCompany | null>(null);
	const [members, setMembers] = useState<(SubCompanyMembership & { profile?: { id: string; full_name: string; email: string } | null })[]>([]);
	const [invites, setInvites] = useState<SubCompanyInvite[]>([]);
	const [myMembershipId, setMyMembershipId] = useState<string | null>(null);

	const fetchData = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const headers = await getAuthHeaders();
			const res = await fetch("/api/sub-company", {
				headers: headers as Record<string, string>,
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				if (res.status === 404) {
					setCompany(null);
					setMembers([]);
					setInvites([]);
					setMyMembershipId(null);
					return;
				}
				throw new Error(data?.error ?? "Failed to load company");
			}
			const payload = data as SubCompanyDataResponse;
			setCompany(payload.company);
			setMembers(payload.members ?? []);
			setInvites(payload.invites ?? []);
			setMyMembershipId(payload.myMembershipId ?? null);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Failed to load company");
			setCompany(null);
			setMembers([]);
			setInvites([]);
			setMyMembershipId(null);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	const createCompany = useCallback(
		async (name: string) => {
			const headers = await getAuthHeaders();
			const res = await fetch("/api/sub-company", {
				method: "POST",
				headers: headers as Record<string, string>,
				body: JSON.stringify({ name: name.trim() }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to create company");
			await fetchData();
		},
		[fetchData],
	);

	const updateCompanyName = useCallback(
		async (name: string) => {
			const headers = await getAuthHeaders();
			const res = await fetch("/api/sub-company", {
				method: "PATCH",
				headers: headers as Record<string, string>,
				body: JSON.stringify({ name: name.trim() }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to update company");
			await fetchData();
		},
		[fetchData],
	);

	const createInvite = useCallback(
		async (email: string, role: SubCompanyRole = "foreman") => {
			if (!company?.id) throw new Error("No company");
			const headers = await getAuthHeaders();
			const res = await fetch("/api/sub-company/invite", {
				method: "POST",
				headers: headers as Record<string, string>,
				body: JSON.stringify({ companyId: company.id, email: email.trim(), role }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to create invite");
			await fetchData();
			return data.invite as SubCompanyInvite & { invite_code: string };
		},
		[company?.id, fetchData],
	);

	const cancelInvite = useCallback(
		async (inviteId: string) => {
			const headers = await getAuthHeaders();
			const res = await fetch(`/api/sub-company/invites/${inviteId}`, {
				method: "PATCH",
				headers: headers as Record<string, string>,
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to cancel invite");
			await fetchData();
		},
		[fetchData],
	);

	const acceptInvite = useCallback(
		async (inviteCode: string) => {
			const headers = await getAuthHeaders();
			const res = await fetch("/api/sub-company/accept-invite", {
				method: "POST",
				headers: headers as Record<string, string>,
				body: JSON.stringify({ inviteCode: inviteCode.trim().toUpperCase() }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to accept invite");
			await fetchData();
		},
		[fetchData],
	);

	const approveMember = useCallback(
		async (membershipId: string) => {
			const headers = await getAuthHeaders();
			const res = await fetch(`/api/sub-company/members/${membershipId}`, {
				method: "PATCH",
				headers: headers as Record<string, string>,
				body: JSON.stringify({ action: "approve" }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to approve member");
			await fetchData();
		},
		[fetchData],
	);

	const revokeMember = useCallback(
		async (membershipId: string) => {
			const headers = await getAuthHeaders();
			const res = await fetch(`/api/sub-company/members/${membershipId}`, {
				method: "DELETE",
				headers: headers as Record<string, string>,
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to revoke member");
			await fetchData();
		},
		[fetchData],
	);

	const isAdmin =
		myMembershipId &&
		members.some(
			(m) => m.id === myMembershipId && m.role === "admin" && m.status === "active",
		);

	return {
		loading,
		error,
		company,
		members,
		invites,
		myMembershipId,
		isAdmin: !!isAdmin,
		refetch: fetchData,
		createCompany,
		updateCompanyName,
		createInvite,
		cancelInvite,
		acceptInvite,
		approveMember,
		revokeMember,
	};
}

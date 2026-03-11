/**
 * Hook for subcontractor company (sub-company) data and actions.
 * All calls go through Next.js API routes with Bearer token auth.
 * Data is cached via TanStack Query.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useAuthHeaders } from "@/hooks/useAuthHeaders";
import { subCompanyKeys } from "@/lib/query-keys";
import type {
	SubCompany,
	SubCompanyInvite,
	SubCompanyMembership,
	SubCompanyRole,
} from "@/lib/types";

interface SubCompanyDataResponse {
	company: SubCompany;
	members: (SubCompanyMembership & {
		profile?: { id: string; full_name: string; email: string } | null;
	})[];
	invites: SubCompanyInvite[];
	myMembershipId: string;
}

interface CreateInviteResponse {
	invite: SubCompanyInvite & { invite_code: string };
	emailSent: boolean;
	emailError?: string | null;
}

async function fetchSubCompanyData(
	getHeaders: () => Promise<HeadersInit>,
): Promise<SubCompanyDataResponse | null> {
	const headers = (await getHeaders()) as Record<string, string>;
	const res = await fetch("/api/sub-company", { headers });
	const data = await res.json().catch(() => ({}));
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(data?.error ?? "Failed to load company");
	return data as SubCompanyDataResponse;
}

export function useSubCompanyData() {
	const { getHeaders } = useAuthHeaders();
	const queryClient = useQueryClient();

	const query = useQuery({
		queryKey: subCompanyKeys.all,
		queryFn: () => fetchSubCompanyData(getHeaders),
		staleTime: 60 * 1000,
	});

	const company = query.data?.company ?? null;
	const members = query.data?.members ?? [];
	const invites = query.data?.invites ?? [];
	const myMembershipId = query.data?.myMembershipId ?? null;
	const loading = query.isLoading;
	const error = query.error
		? query.error instanceof Error
			? query.error.message
			: "Failed to load company"
		: null;

	const invalidate = useCallback(() => {
		queryClient.invalidateQueries({ queryKey: subCompanyKeys.all });
	}, [queryClient]);

	const createCompanyMutation = useMutation({
		mutationFn: async (name: string) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch("/api/sub-company", {
				method: "POST",
				headers,
				body: JSON.stringify({ name: name.trim() }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to create company");
		},
		onSuccess: invalidate,
	});

	const updateCompanyNameMutation = useMutation({
		mutationFn: async (name: string) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch("/api/sub-company", {
				method: "PATCH",
				headers,
				body: JSON.stringify({ name: name.trim() }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to update company");
		},
		onSuccess: invalidate,
	});

	const createInviteMutation = useMutation({
		mutationFn: async ({
			email,
			role,
			companyId,
		}: {
			email: string;
			role: SubCompanyRole;
			companyId: string;
		}) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch("/api/sub-company/invite", {
				method: "POST",
				headers,
				body: JSON.stringify({ companyId, email: email.trim(), role }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to create invite");
			return data as CreateInviteResponse;
		},
		onSuccess: invalidate,
	});

	const cancelInviteMutation = useMutation({
		mutationFn: async (inviteId: string) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`/api/sub-company/invites/${inviteId}`, {
				method: "PATCH",
				headers,
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to cancel invite");
		},
		onSuccess: invalidate,
	});

	const acceptInviteMutation = useMutation({
		mutationFn: async (inviteCode: string) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch("/api/sub-company/accept-invite", {
				method: "POST",
				headers,
				body: JSON.stringify({ inviteCode: inviteCode.trim().toUpperCase() }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to accept invite");
		},
		onSuccess: invalidate,
	});

	const approveMemberMutation = useMutation({
		mutationFn: async (membershipId: string) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`/api/sub-company/members/${membershipId}`, {
				method: "PATCH",
				headers,
				body: JSON.stringify({ action: "approve" }),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to approve member");
		},
		onSuccess: invalidate,
	});

	const revokeMemberMutation = useMutation({
		mutationFn: async (membershipId: string) => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`/api/sub-company/members/${membershipId}`, {
				method: "DELETE",
				headers,
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error ?? "Failed to revoke member");
		},
		onSuccess: invalidate,
	});

	const createCompany = useCallback(
		async (name: string) => {
			await createCompanyMutation.mutateAsync(name);
		},
		[createCompanyMutation],
	);

	const updateCompanyName = useCallback(
		async (name: string) => {
			await updateCompanyNameMutation.mutateAsync(name);
		},
		[updateCompanyNameMutation],
	);

	const createInvite = useCallback(
		async (email: string, role: SubCompanyRole = "foreman") => {
			if (!company?.id) throw new Error("No company");
			return createInviteMutation.mutateAsync({
				email,
				role,
				companyId: company.id,
			});
		},
		[company?.id, createInviteMutation],
	);

	const cancelInvite = useCallback(
		async (inviteId: string) => {
			await cancelInviteMutation.mutateAsync(inviteId);
		},
		[cancelInviteMutation],
	);

	const acceptInvite = useCallback(
		async (inviteCode: string) => {
			await acceptInviteMutation.mutateAsync(inviteCode);
		},
		[acceptInviteMutation],
	);

	const approveMember = useCallback(
		async (membershipId: string) => {
			await approveMemberMutation.mutateAsync(membershipId);
		},
		[approveMemberMutation],
	);

	const revokeMember = useCallback(
		async (membershipId: string) => {
			await revokeMemberMutation.mutateAsync(membershipId);
		},
		[revokeMemberMutation],
	);

	const isAdmin =
		myMembershipId &&
		members.some(
			(m) =>
				m.id === myMembershipId && m.role === "admin" && m.status === "active",
		);

	return {
		loading,
		error,
		company,
		members,
		invites,
		myMembershipId,
		isAdmin: !!isAdmin,
		refetch: query.refetch,
		createCompany,
		updateCompanyName,
		createInvite,
		cancelInvite,
		acceptInvite,
		approveMember,
		revokeMember,
	};
}

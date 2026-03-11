"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface SubCompanyAccess {
	isForeman: boolean;
	isAdmin: boolean;
	companyId: string | null;
	assignedJobIds: string[];
	assignedExternalJobIds: string[];
	permissions: Record<string, boolean>;
	ownerProfileId: string | null;
	loading: boolean;
}

const DEFAULT_PERMISSIONS: Record<string, boolean> = {
	view_jobs: true,
	view_available_jobs: true,
	view_bids: true,
	view_tenders: true,
	view_projects: true,
	view_messages: true,
	view_calendar: true,
	view_site_diary: true,
	view_documents: true,
	view_invoices: true,
	view_capacity: true,
	view_reviews: true,
	view_referrals: true,
	view_profile: true,
	view_external_jobs: true,
	edit_personal_info: true,
	edit_gst: false,
	edit_pro_details: true,
	edit_trades: false,
	edit_service_area: false,
	edit_insurance: false,
	edit_portfolio: true,
	edit_site_diary: true,
	upload_documents: true,
	upload_photos: true,
	manage_invoices: false,
};

export function useSubCompanyAccess(): SubCompanyAccess {
	const { profile } = useAuth();
	const [state, setState] = useState<SubCompanyAccess>({
		isForeman: false,
		isAdmin: false,
		companyId: null,
		assignedJobIds: [],
		assignedExternalJobIds: [],
		permissions: DEFAULT_PERMISSIONS,
		ownerProfileId: null,
		loading: true,
	});

	useEffect(() => {
		if (!profile?.id) {
			setState((prev) => ({ ...prev, loading: false }));
			return;
		}
		loadAccess();
	}, [profile?.id]);

	const loadAccess = async () => {
		if (!profile?.id) return;

		try {
			const { data: membership } = await supabase
				.from("sub_company_memberships")
				.select("id, company_id, role, permissions")
				.eq("profile_id", profile.id)
				.eq("status", "active")
				.maybeSingle();

			if (!membership) {
				setState((prev) => ({ ...prev, loading: false }));
				return;
			}

			const isAdmin = membership.role === "admin";
			const isForeman = membership.role === "foreman";

			const { data: company } = await supabase
				.from("sub_companies")
				.select("owner_profile_id")
				.eq("id", membership.company_id)
				.single();

			let assignedJobIds: string[] = [];
			let assignedExternalJobIds: string[] = [];
			if (isForeman) {
				const [{ data: assignments }, { data: extAssignments }] =
					await Promise.all([
						supabase
							.from("sub_company_job_assignments")
							.select("job_id")
							.eq("membership_id", membership.id),
						supabase
							.from("sub_company_external_job_assignments")
							.select("external_job_id")
							.eq("membership_id", membership.id),
					]);
				assignedJobIds = (assignments || []).map(
					(a: { job_id: string }) => a.job_id,
				);
				assignedExternalJobIds = (extAssignments || []).map(
					(a: { external_job_id: string }) => a.external_job_id,
				);
			}

			const perms = membership.permissions as Record<string, boolean> | null;

			setState({
				isForeman,
				isAdmin,
				companyId: membership.company_id,
				assignedJobIds,
				assignedExternalJobIds,
				permissions: { ...DEFAULT_PERMISSIONS, ...(perms || {}) },
				ownerProfileId: company?.owner_profile_id || null,
				loading: false,
			});
		} catch {
			setState((prev) => ({ ...prev, loading: false }));
		}
	};

	return state;
}

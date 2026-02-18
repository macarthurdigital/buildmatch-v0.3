export type MembershipStatus = "pending" | "active" | "revoked";
export type CompanyRole = "admin" | "site_manager" | "other";

export const COMPANY_ROLE_LABELS: Record<CompanyRole, string> = {
	admin: "Company Admin",
	site_manager: "Site Manager",
	other: "Other",
};

export interface Company {
	id: string;
	name: string;
	owner_profile_id: string;
}

export interface MembershipRow {
	id: string;
	company_id: string;
	profile_id: string;
	role: CompanyRole;
	status: MembershipStatus;
	created_at: string;
	profile?: { full_name: string; email: string } | null;
}

export interface InviteRow {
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

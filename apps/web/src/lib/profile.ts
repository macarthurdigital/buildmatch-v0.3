import { supabase } from "@/integrations/supabase/client";

export type CreateProfileParams = {
	userId: string;
	role: "builder" | "subcontractor" | "admin";
	email: string;
	fullName: string;
	phone?: string;
	companyName?: string;
	abn?: string;
	builderLicenseNumber?: string;
	applicationStatus?: string;
	referredBy?: string;
	accessToken?: string; // Not used with SQL function, kept for compatibility
	trades?: string[]; // Required for subcontractor role
	yearsExperience?: number | string; // Required for subcontractor role
};

export type CreateProfileResponse = {
	success: boolean;
	profileId: string;
};

export async function createProfile(
	params: CreateProfileParams,
): Promise<CreateProfileResponse> {
	// Call the SQL function directly via RPC
	// Note: SQL function only accepts 'builder' or 'subcontractor' for profiles
	// Admin role is handled via user_roles table only
	if (params.role === "admin") {
		throw new Error("Admin profiles cannot be created via signup");
	}

	// Build RPC parameters, only including defined values
	const rpcParams: Record<string, any> = {
		p_user_id: params.userId,
		p_role: params.role,
		p_email: params.email,
		p_full_name: params.fullName,
		p_application_status: params.applicationStatus || "pending",
	};

	if (params.phone) rpcParams.p_phone = params.phone;
	if (params.companyName) rpcParams.p_company_name = params.companyName;
	if (params.abn) rpcParams.p_abn = params.abn;
	if (params.builderLicenseNumber) rpcParams.p_builder_license_number = params.builderLicenseNumber;
	if (params.referredBy) rpcParams.p_referred_by = params.referredBy;
	if (params.trades && params.trades.length > 0) rpcParams.p_trades = params.trades;
	if (params.yearsExperience !== undefined) {
		rpcParams.p_years_experience = Number.parseInt(String(params.yearsExperience));
	}

	const { data: profileId, error } = await supabase.rpc(
		"create_profile_on_signup",
		rpcParams as any, // Type assertion to bypass type check for RPC
	);

	if (error) {
		throw new Error(error.message || "Failed to create profile");
	}

	if (!profileId) {
		throw new Error("Profile creation returned no profile ID");
	}

	return {
		success: true,
		profileId: profileId as string,
	};
}

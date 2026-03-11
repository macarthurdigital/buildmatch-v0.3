import type { SupabaseClient } from "@supabase/supabase-js";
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
	if (params.role === "admin") {
		throw new Error("Admin profiles cannot be created via signup");
	}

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
	if (params.builderLicenseNumber)
		rpcParams.p_builder_license_number = params.builderLicenseNumber;
	if (params.referredBy) rpcParams.p_referred_by = params.referredBy;
	if (params.trades && params.trades.length > 0)
		rpcParams.p_trades = params.trades;
	if (params.yearsExperience !== undefined) {
		rpcParams.p_years_experience = Number.parseInt(
			String(params.yearsExperience),
		);
	}

	console.log(
		"[PROFILE] Calling create_profile_on_signup RPC with params:",
		JSON.stringify(rpcParams, null, 2),
	);

	const { data: profileId, error } = await supabase.rpc(
		"create_profile_on_signup",
		rpcParams as any,
	);

	if (error) {
		console.error(
			"[PROFILE] RPC error:",
			error.message,
			error.details,
			error.hint,
			error.code,
		);
		throw new Error(error.message || "Failed to create profile");
	}

	if (!profileId) {
		console.error("[PROFILE] RPC returned no profile ID. data:", profileId);
		throw new Error("Profile creation returned no profile ID");
	}

	console.log("[PROFILE] Profile created successfully, profileId:", profileId);
	return {
		success: true,
		profileId: profileId as string,
	};
}

/**
 * Server-only: creates a profile using the provided Supabase admin client.
 * Use this in API routes to bypass RLS (service role key required).
 */
export async function createProfileServer(
	admin: SupabaseClient,
	params: Omit<CreateProfileParams, "accessToken">,
): Promise<CreateProfileResponse> {
	if (params.role === "admin") {
		throw new Error("Admin profiles cannot be created via signup");
	}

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
	if (params.builderLicenseNumber)
		rpcParams.p_builder_license_number = params.builderLicenseNumber;
	if (params.referredBy) rpcParams.p_referred_by = params.referredBy;
	if (params.trades && params.trades.length > 0)
		rpcParams.p_trades = params.trades;
	if (params.yearsExperience !== undefined) {
		rpcParams.p_years_experience = Number.parseInt(
			String(params.yearsExperience),
		);
	}

	console.log(
		"[PROFILE:SERVER] Calling create_profile_on_signup RPC:",
		JSON.stringify(rpcParams, null, 2),
	);

	const { data: profileId, error } = await admin.rpc(
		"create_profile_on_signup",
		rpcParams as any,
	);

	if (error) {
		console.error(
			"[PROFILE:SERVER] RPC error:",
			error.message,
			error.details,
			error.hint,
			error.code,
		);
		throw new Error(error.message || "Failed to create profile");
	}

	if (!profileId) {
		console.error("[PROFILE:SERVER] RPC returned no profile ID");
		throw new Error("Profile creation returned no profile ID");
	}

	console.log("[PROFILE:SERVER] Profile created, profileId:", profileId);
	return { success: true, profileId: profileId as string };
}

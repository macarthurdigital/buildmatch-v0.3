import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Checks whether a subcontractor can receive payments (Stripe Connect account
 * exists, onboarding complete, charges enabled).
 * Note: stripe_accounts table is not in generated Supabase types yet; client is cast internally.
 */
export async function canSubcontractorReceivePayments(
	supabaseClient: SupabaseClient,
	profileId: string,
): Promise<boolean> {
	const { data } = await (supabaseClient as any)
		.from("stripe_accounts")
		.select("onboarding_status, charges_enabled")
		.eq("profile_id", profileId)
		.maybeSingle();

	return Boolean(
		data &&
			data.onboarding_status === "complete" &&
			data.charges_enabled === true,
	);
}

/**
 * Stripe configuration constants
 */

export const STRIPE_CURRENCY = "aud"; // Australian Dollars

export const STRIPE_CONFIG = {
	currency: STRIPE_CURRENCY,
	// Minimum charge amount in cents (AUD $0.50)
	minChargeAmount: 50,
} as const;

/** Builder subscription Price IDs (recurring monthly). Set in env. */
export const STRIPE_PRICE_BUILDER_PRO =
	process.env.STRIPE_PRICE_BUILDER_PRO ?? "";
export const STRIPE_PRICE_BUILDER_PREMIUM =
	process.env.STRIPE_PRICE_BUILDER_PREMIUM ?? "";

export type BuilderPlanSlug = "pro" | "premium";

const PRICE_ID_BY_PLAN: Record<BuilderPlanSlug, string> = {
	pro: STRIPE_PRICE_BUILDER_PRO,
	premium: STRIPE_PRICE_BUILDER_PREMIUM,
};

export function getBuilderPriceId(plan: BuilderPlanSlug): string | null {
	const id = PRICE_ID_BY_PLAN[plan];
	return id || null;
}

/** Map Stripe Price ID to builder plan_type for subscriptions table */
export function getBuilderPlanFromPriceId(
	priceId: string,
): BuilderPlanSlug | null {
	if (priceId === STRIPE_PRICE_BUILDER_PRO) return "pro";
	if (priceId === STRIPE_PRICE_BUILDER_PREMIUM) return "premium";
	return null;
}

/** Subcontractor subscription Price ID (recurring monthly). Set in env. */
export const STRIPE_PRICE_SUBCONTRACTOR_PREMIUM =
	process.env.STRIPE_PRICE_SUBCONTRACTOR_PREMIUM ?? "";

export type SubcontractorPlanSlug = "premium";

/** plan_type value stored in subscriptions table for subcontractor plans */
export type SubcontractorPlanType = "subcontractor_premium";

export function getSubcontractorPriceId(
	plan: SubcontractorPlanSlug = "premium",
): string | null {
	const id = plan === "premium" ? STRIPE_PRICE_SUBCONTRACTOR_PREMIUM : "";
	return id || null;
}

/** Map Stripe Price ID to subcontractor plan_type for subscriptions table */
export function getSubcontractorPlanFromPriceId(
	priceId: string,
): SubcontractorPlanType | null {
	if (priceId === STRIPE_PRICE_SUBCONTRACTOR_PREMIUM)
		return "subcontractor_premium";
	return null;
}

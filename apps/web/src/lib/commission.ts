export interface CommissionRuleInput {
	/** Job/bid amount ex GST (preferred) or raw if you don't have ex-GST yet. */
	amountExGst: number;
	/** Completed job count with the same builder (accepted + job.status=completed). */
	completedJobsWithBuilder: number;
	/** Optional one-time discount multiplier (e.g. 0.5 for 50% off). */
	discountMultiplier?: number | null;
}

export interface CommissionRuleOutput {
	baseRate: number;
	finalRate: number;
	reason: "large_job" | "repeat_3_plus" | "standard";
	discountApplied: boolean;
}

/**
 * Platform commission rules:
 * - Base 10%
 * - 5% if amount >= $75k
 * - 7.5% if 3+ completed jobs with the same builder (unless $75k+, which stays 5%)
 * - Optional referral discount: multiply the rate (e.g. 50% off => x0.5)
 */
export function getCommissionRate(
	input: CommissionRuleInput,
): CommissionRuleOutput {
	const amount = Number.isFinite(input.amountExGst) ? input.amountExGst : 0;
	const completed = Math.max(0, input.completedJobsWithBuilder ?? 0);

	let baseRate = 0.1;
	let reason: CommissionRuleOutput["reason"] = "standard";

	if (amount >= 75000) {
		baseRate = 0.05;
		reason = "large_job";
	} else if (completed >= 3) {
		baseRate = 0.075;
		reason = "repeat_3_plus";
	}

	const mult = input.discountMultiplier ?? null;
	const discountApplied =
		typeof mult === "number" && Number.isFinite(mult) && mult > 0 && mult < 1;
	// Multiplier logic: 0.5 = 50% reduction in commission rate (e.g., 10% * 0.5 = 5%)
	const finalRate = discountApplied ? baseRate * mult : baseRate;

	return { baseRate, finalRate, reason, discountApplied };
}

/**
 * Calculate application fee amount in cents for Stripe PaymentIntent.
 * @param amountInCents - Payment amount in cents (e.g., 10000 for $100.00)
 * @param commissionRate - Commission rate as decimal (e.g., 0.1 for 10%)
 * @returns Application fee amount in cents, rounded to nearest cent
 */
export function calculateApplicationFee(
	amountInCents: number,
	commissionRate: number,
): number {
	if (!Number.isFinite(amountInCents) || amountInCents < 0) {
		return 0;
	}

	if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate > 1) {
		return 0;
	}

	// Calculate fee: amount * rate
	const fee = amountInCents * commissionRate;

	// Round to nearest cent
	return Math.round(fee);
}

/**
 * Get commission rate and calculate application fee for a milestone payment.
 * @param milestoneAmountInCents - Milestone amount in cents
 * @param jobAmountExGst - Total job amount excluding GST
 * @param completedJobsWithBuilder - Number of completed jobs with the same builder
 * @param discountMultiplier - Optional discount multiplier (e.g., 0.5 for 50% off)
 * @returns Object with commission rate and application fee amount in cents
 */
export function getCommissionRateAndFee(
	milestoneAmountInCents: number,
	jobAmountExGst: number,
	completedJobsWithBuilder: number,
	discountMultiplier?: number | null,
): {
	commissionRate: number;
	applicationFeeInCents: number;
	baseRate: number;
	reason: "large_job" | "repeat_3_plus" | "standard";
	discountApplied: boolean;
} {
	const commission = getCommissionRate({
		amountExGst: jobAmountExGst,
		completedJobsWithBuilder,
		discountMultiplier,
	});

	const applicationFeeInCents = calculateApplicationFee(
		milestoneAmountInCents,
		commission.finalRate,
	);

	return {
		commissionRate: commission.finalRate,
		applicationFeeInCents,
		baseRate: commission.baseRate,
		reason: commission.reason,
		discountApplied: commission.discountApplied,
	};
}

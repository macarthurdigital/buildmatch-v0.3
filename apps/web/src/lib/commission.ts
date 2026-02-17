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
  reason: 'large_job' | 'repeat_3_plus' | 'standard';
  discountApplied: boolean;
}

export interface CommissionRateAndFeeResult {
  commissionRate: number;
  reason: CommissionRuleOutput['reason'];
  discountApplied: boolean;
  applicationFeeInCents: number;
}

/**
 * Platform commission rules:
 * - Base 10%
 * - 5% if amount >= $75k
 * - 7.5% if 3+ completed jobs with the same builder (unless $75k+, which stays 5%)
 * - Optional referral discount: multiply the rate (e.g. 50% off => x0.5)
 */
export function getCommissionRate(input: CommissionRuleInput): CommissionRuleOutput {
  const amount = Number.isFinite(input.amountExGst) ? input.amountExGst : 0;
  const completed = Math.max(0, input.completedJobsWithBuilder ?? 0);

  let baseRate = 0.10;
  let reason: CommissionRuleOutput['reason'] = 'standard';

  if (amount >= 75000) {
    baseRate = 0.05;
    reason = 'large_job';
  } else if (completed >= 3) {
    baseRate = 0.075;
    reason = 'repeat_3_plus';
  }

  const mult = input.discountMultiplier ?? null;
  const discountApplied = typeof mult === 'number' && Number.isFinite(mult) && mult > 0 && mult < 1;
  const finalRate = discountApplied ? baseRate * mult : baseRate;

  return { baseRate, finalRate, reason, discountApplied };
}

/**
 * Returns the commission rate (from existing rules) and the platform application fee in cents
 * for a given payment amount. Used by the payment-intents API to set Stripe application_fee_amount.
 */
export function getCommissionRateAndFee(
  amountInCents: number,
  jobAmountExGst: number,
  completedJobsWithBuilder: number,
  discountMultiplier?: number | null,
): CommissionRateAndFeeResult {
  const result = getCommissionRate({
    amountExGst: jobAmountExGst,
    completedJobsWithBuilder,
    discountMultiplier,
  });
  const amount = Number.isFinite(amountInCents) ? amountInCents : 0;
  const rate = Number.isFinite(result.finalRate) ? result.finalRate : 0;
  const applicationFeeInCents = Math.max(0, Math.round(amount * rate));
  return {
    commissionRate: result.finalRate,
    reason: result.reason,
    discountApplied: result.discountApplied,
    applicationFeeInCents,
  };
}

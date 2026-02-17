/**
 * GST (Goods and Services Tax) utilities for Australian construction marketplace
 * Australian GST rate is 10%
 */

export const GST_RATE = 0.10;

export interface GSTBreakdown {
  /** Original amount (either ex-GST or inc-GST depending on input) */
  originalAmount: number;
  /** Amount excluding GST */
  exGst: number;
  /** GST component only */
  gstAmount: number;
  /** Total amount including GST */
  incGst: number;
  /** Whether the original amount was GST-inclusive */
  wasInclusive: boolean;
  /** Whether GST applies (subcontractor is GST registered) */
  gstApplies: boolean;
}

/**
 * Calculate GST breakdown from an amount
 * @param amount - The original amount
 * @param isGstInclusive - Whether the amount includes GST
 * @param isGstRegistered - Whether the subcontractor is GST registered
 * @returns GST breakdown with all amounts
 */
export function calculateGST(
  amount: number,
  isGstInclusive: boolean,
  isGstRegistered: boolean
): GSTBreakdown {
  // If not GST registered, no GST applies
  if (!isGstRegistered) {
    return {
      originalAmount: amount,
      exGst: amount,
      gstAmount: 0,
      incGst: amount,
      wasInclusive: isGstInclusive,
      gstApplies: false
    };
  }

  let exGst: number;
  let gstAmount: number;
  let incGst: number;

  if (isGstInclusive) {
    // Amount includes GST, need to extract it
    // Formula: exGst = amount / 1.10
    exGst = amount / (1 + GST_RATE);
    gstAmount = amount - exGst;
    incGst = amount;
  } else {
    // Amount excludes GST, need to add it
    exGst = amount;
    gstAmount = amount * GST_RATE;
    incGst = amount + gstAmount;
  }

  return {
    originalAmount: amount,
    exGst: Math.round(exGst * 100) / 100,
    gstAmount: Math.round(gstAmount * 100) / 100,
    incGst: Math.round(incGst * 100) / 100,
    wasInclusive: isGstInclusive,
    gstApplies: true
  };
}

/**
 * Format currency for display
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
}

/**
 * Calculate platform commission with GST
 * Platform commission always attracts GST as BuildMatch is GST registered
 * @param amount - The amount to calculate commission on (should be ex-GST of the job)
 * @param commissionRate - The commission rate (e.g., 0.10 for 10%, 0.05 for 5%)
 * @returns Commission breakdown including GST
 */
export function calculateCommissionWithGST(
  amount: number,
  commissionRate: number
): {
  commissionExGst: number;
  commissionGst: number;
  commissionIncGst: number;
  netToSubcontractor: number;
} {
  const commissionExGst = amount * commissionRate;
  const commissionGst = commissionExGst * GST_RATE;
  const commissionIncGst = commissionExGst + commissionGst;
  const netToSubcontractor = amount - commissionIncGst;

  return {
    commissionExGst: Math.round(commissionExGst * 100) / 100,
    commissionGst: Math.round(commissionGst * 100) / 100,
    commissionIncGst: Math.round(commissionIncGst * 100) / 100,
    netToSubcontractor: Math.round(netToSubcontractor * 100) / 100
  };
}

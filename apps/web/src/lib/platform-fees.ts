/**
 * Platform fee: display label, types, and helpers.
 * Source of truth for stored fees: payment_intents.application_fee_amount (cents).
 */

/** Display label for the platform fee line item (invoices, receipts, UI). */
export const PLATFORM_FEE_LABEL = "BuildMatch platform fee";

/**
 * Platform fee amount in cents.
 * Stored in DB as payment_intents.application_fee_amount.
 */
export type PlatformFeeCents = number;

/**
 * Converts platform fee from cents to dollars for display.
 */
export function platformFeeCentsToDollars(cents: PlatformFeeCents): number {
	return Math.round((cents / 100) * 100) / 100;
}

/**
 * Formats platform fee in cents as currency string (AUD).
 */
export function formatPlatformFeeCents(cents: PlatformFeeCents): string {
	return new Intl.NumberFormat("en-AU", {
		style: "currency",
		currency: "AUD",
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(cents / 100);
}

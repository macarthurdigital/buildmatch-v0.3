/**
 * Helpers for bid amount calculations.
 * Cost-plus bids store amount = cost and margin_percent = margin;
 * the total price is cost × (1 + margin_percent / 100).
 */

export interface BidAmountShape {
	amount: number;
	pricing_type?: string;
	margin_percent?: number | null;
}

/**
 * Returns the total bid amount (price the builder pays).
 * For cost_plus: cost + margin. For other pricing types: amount as stored.
 */
export function getBidTotalAmount(
	bid: BidAmountShape | null | undefined,
): number {
	if (bid == null) return 0;
	const amount = Number(bid.amount) || 0;
	if (
		bid.pricing_type === "cost_plus" &&
		bid.margin_percent != null &&
		typeof bid.margin_percent === "number"
	) {
		const total = amount * (1 + bid.margin_percent / 100);
		return Math.round(total * 100) / 100;
	}
	return amount;
}

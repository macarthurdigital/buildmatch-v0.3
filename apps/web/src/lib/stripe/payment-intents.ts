/**
 * Shared utilities and types for payment intent operations
 */

/**
 * Payment intent status values from Stripe
 */
export const PAYMENT_INTENT_STATUS = {
	REQUIRES_PAYMENT_METHOD: "requires_payment_method",
	REQUIRES_CONFIRMATION: "requires_confirmation",
	REQUIRES_ACTION: "requires_action",
	PROCESSING: "processing",
	REQUIRES_CAPTURE: "requires_capture",
	SUCCEEDED: "succeeded",
	CANCELED: "canceled",
} as const;

export type PaymentIntentStatus =
	(typeof PAYMENT_INTENT_STATUS)[keyof typeof PAYMENT_INTENT_STATUS];

/**
 * Check if a payment intent can be canceled
 */
export function canCancelPaymentIntent(status: string): boolean {
	return [
		PAYMENT_INTENT_STATUS.REQUIRES_PAYMENT_METHOD,
		PAYMENT_INTENT_STATUS.REQUIRES_CONFIRMATION,
		PAYMENT_INTENT_STATUS.REQUIRES_CAPTURE,
	].includes(status as PaymentIntentStatus);
}

/**
 * Check if a payment intent can be captured (or confirmed then captured)
 */
export function canCapturePaymentIntent(status: string): boolean {
	return [
		PAYMENT_INTENT_STATUS.REQUIRES_CAPTURE,
		PAYMENT_INTENT_STATUS.REQUIRES_CONFIRMATION,
	].includes(status as PaymentIntentStatus);
}

/**
 * Check if a payment intent is in a terminal state
 */
export function isTerminalStatus(status: string): boolean {
	return [
		PAYMENT_INTENT_STATUS.SUCCEEDED,
		PAYMENT_INTENT_STATUS.CANCELED,
	].includes(status as PaymentIntentStatus);
}

/**
 * Get user-friendly status label
 */
export function getPaymentStatusLabel(status: string): string {
	const labels: Record<string, string> = {
		[PAYMENT_INTENT_STATUS.REQUIRES_PAYMENT_METHOD]: "Requires Payment Method",
		[PAYMENT_INTENT_STATUS.REQUIRES_CONFIRMATION]: "Requires Confirmation",
		[PAYMENT_INTENT_STATUS.REQUIRES_ACTION]: "Requires Action",
		[PAYMENT_INTENT_STATUS.PROCESSING]: "Processing",
		[PAYMENT_INTENT_STATUS.REQUIRES_CAPTURE]: "Authorized",
		[PAYMENT_INTENT_STATUS.SUCCEEDED]: "Paid",
		[PAYMENT_INTENT_STATUS.CANCELED]: "Canceled",
	};
	return labels[status] || status;
}

/**
 * Get status variant for UI badges
 */
export function getPaymentStatusVariant(
	status: string,
): "default" | "secondary" | "destructive" | "outline" {
	if (status === PAYMENT_INTENT_STATUS.SUCCEEDED) {
		return "outline";
	}
	if (status === PAYMENT_INTENT_STATUS.CANCELED) {
		return "destructive";
	}
	if (
		status === PAYMENT_INTENT_STATUS.REQUIRES_CAPTURE ||
		status === PAYMENT_INTENT_STATUS.PROCESSING
	) {
		return "default";
	}
	return "secondary";
}

/**
 * Get status color for UI
 */
export function getPaymentStatusColor(status: string): string {
	if (status === PAYMENT_INTENT_STATUS.SUCCEEDED) {
		return "text-green-600";
	}
	if (status === PAYMENT_INTENT_STATUS.CANCELED) {
		return "text-red-600";
	}
	if (
		status === PAYMENT_INTENT_STATUS.REQUIRES_CAPTURE ||
		status === PAYMENT_INTENT_STATUS.PROCESSING
	) {
		return "text-blue-600";
	}
	return "text-muted-foreground";
}

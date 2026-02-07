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
	REFUNDED: "refunded",
	PARTIALLY_REFUNDED: "partially_refunded",
	DISPUTED: "disputed",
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
 * Check if a payment intent can be refunded (succeeded or partially refunded).
 * Hide for refunded, canceled, disputed, and non-terminal states.
 */
export function canRefundPaymentIntent(status: string): boolean {
	return (
		status === PAYMENT_INTENT_STATUS.SUCCEEDED ||
		status === PAYMENT_INTENT_STATUS.PARTIALLY_REFUNDED
	);
}

/**
 * Whether to show the "Pay" button (no PI yet, or PI is still capturable).
 * Returns false for terminal states (succeeded, refunded, partially_refunded, canceled, disputed).
 */
export function canShowPayForPayment(status: string | undefined): boolean {
	if (status === undefined) return true;
	return canCapturePaymentIntent(status);
}

export type HourlyPaymentDisplayState =
	| "needs_payment"
	| "paid"
	| "refunded"
	| "partially_refunded"
	| "disputed"
	| "other";

/**
 * Map payment intent status to a display state for hourly payment card copy and UI.
 */
export function getHourlyPaymentDisplayState(
	status: string | undefined,
): HourlyPaymentDisplayState {
	if (status === undefined) return "needs_payment";
	if (status === PAYMENT_INTENT_STATUS.SUCCEEDED) return "paid";
	if (status === PAYMENT_INTENT_STATUS.REFUNDED) return "refunded";
	if (status === PAYMENT_INTENT_STATUS.PARTIALLY_REFUNDED)
		return "partially_refunded";
	if (status === PAYMENT_INTENT_STATUS.DISPUTED) return "disputed";
	if (canCapturePaymentIntent(status)) return "needs_payment";
	return "other";
}

/**
 * Check if a payment intent is in a terminal state
 */
export function isTerminalStatus(status: string): boolean {
	return [
		PAYMENT_INTENT_STATUS.SUCCEEDED,
		PAYMENT_INTENT_STATUS.CANCELED,
		PAYMENT_INTENT_STATUS.REFUNDED,
		PAYMENT_INTENT_STATUS.PARTIALLY_REFUNDED,
		PAYMENT_INTENT_STATUS.DISPUTED,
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
		[PAYMENT_INTENT_STATUS.REFUNDED]: "Refunded",
		[PAYMENT_INTENT_STATUS.PARTIALLY_REFUNDED]: "Partially Refunded",
		[PAYMENT_INTENT_STATUS.DISPUTED]: "Disputed",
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
	if (
		status === PAYMENT_INTENT_STATUS.CANCELED ||
		status === PAYMENT_INTENT_STATUS.DISPUTED
	) {
		return "destructive";
	}
	if (
		status === PAYMENT_INTENT_STATUS.REFUNDED ||
		status === PAYMENT_INTENT_STATUS.PARTIALLY_REFUNDED
	) {
		return "secondary";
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
	if (
		status === PAYMENT_INTENT_STATUS.CANCELED ||
		status === PAYMENT_INTENT_STATUS.DISPUTED
	) {
		return "text-red-600";
	}
	if (
		status === PAYMENT_INTENT_STATUS.REFUNDED ||
		status === PAYMENT_INTENT_STATUS.PARTIALLY_REFUNDED
	) {
		return "text-amber-600";
	}
	if (
		status === PAYMENT_INTENT_STATUS.REQUIRES_CAPTURE ||
		status === PAYMENT_INTENT_STATUS.PROCESSING
	) {
		return "text-blue-600";
	}
	return "text-muted-foreground";
}

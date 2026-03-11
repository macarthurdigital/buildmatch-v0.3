/**
 * Shared types for refund request components and API responses.
 */

export interface RefundRequestRow {
	id: string;
	payment_intent_id: string;
	amount_dollars: number;
	reason: string;
	status: string;
	payment_label: string;
	builder_response_amount_dollars?: number | null;
	builder_response_reason?: string | null;
}

export interface RefundRequestItem extends RefundRequestRow {
	requested_by_profile_id: string;
	created_at: string;
	requested_by_name: string;
	responded_at?: string | null;
}

export interface RefundablePayment {
	payment_intent_id: string;
	label: string;
	max_refund_dollars: number;
}

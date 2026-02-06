/**
 * Hook for fetching payment intent status for a milestone
 * Supports polling for async payment status updates (e.g., bank transfers)
 */

import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

export interface PaymentIntentData {
	id: string;
	stripe_payment_intent_id: string;
	status: string;
	amount: number;
	application_fee_amount?: number;
	net_amount?: number;
	created_at: string;
	updated_at: string;
	metadata?: Record<string, unknown>;
	payment_method?: {
		type: string;
		last4: string;
		brand?: string | null;
	};
}

interface UsePaymentIntentResult {
	paymentIntent: PaymentIntentData | null;
	loading: boolean;
	error: string | null;
	refetch: () => Promise<void>;
}

/**
 * Fetches payment intent for a milestone
 */
export function usePaymentIntent(
	milestoneId: string | null | undefined,
	options?: {
		/** Enable polling for status updates (useful for bank transfers) */
		polling?: boolean;
		/** Polling interval in milliseconds (default: 5000) */
		pollInterval?: number;
		/** Stop polling when status reaches terminal state */
		stopOnTerminal?: boolean;
	},
): UsePaymentIntentResult {
	const [paymentIntent, setPaymentIntent] = useState<PaymentIntentData | null>(
		null,
	);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const paymentIntentStatusRef = useRef<string | null>(null);
	paymentIntentStatusRef.current = paymentIntent?.status ?? null;

	const fetchPaymentIntent = useCallback(async () => {
		if (!milestoneId) {
			setPaymentIntent(null);
			setLoading(false);
			return;
		}

		try {
			setLoading(true);
			setError(null);

			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			const response = await fetch(
				`/api/stripe/payment-intents/${milestoneId}`,
				{
					headers: {
						Authorization: `Bearer ${session.access_token}`,
					},
				},
			);

			if (!response.ok) {
				if (response.status === 404) {
					// No payment intent exists yet - this is OK
					setPaymentIntent(null);
					setLoading(false);
					return;
				}
				const errorData = await response.json();
				throw new Error(errorData.error || "Failed to fetch payment intent");
			}

			const data = await response.json();
			if (data.success && data.payment_intent) {
				setPaymentIntent(data.payment_intent);
			} else {
				setPaymentIntent(null);
			}
		} catch (err: any) {
			logger.error("Error fetching payment intent:", err);
			setError(err.message || "Failed to fetch payment intent");
			setPaymentIntent(null);
		} finally {
			setLoading(false);
		}
	}, [milestoneId]);

	useEffect(() => {
		fetchPaymentIntent();

		// Set up polling if enabled (do not add paymentIntent to deps - would cause fetch loop)
		if (options?.polling && milestoneId) {
			const pollInterval = options.pollInterval || 5000;
			const interval = setInterval(() => {
				if (options.stopOnTerminal) {
					const status = paymentIntentStatusRef.current;
					if (
						status === "succeeded" ||
						status === "canceled"
					) {
						return;
					}
				}
				fetchPaymentIntent();
			}, pollInterval);

			return () => clearInterval(interval);
		}
	}, [milestoneId, fetchPaymentIntent, options?.polling, options?.pollInterval, options?.stopOnTerminal]);

	return {
		paymentIntent,
		loading,
		error,
		refetch: fetchPaymentIntent,
	};
}

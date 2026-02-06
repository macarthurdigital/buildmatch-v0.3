/**
 * Hook for payment intent operations (create, capture, cancel)
 * Provides unified error handling and loading states
 */

import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

export interface CreatePaymentIntentParams {
	milestone_id: string;
}

export interface CapturePaymentIntentParams {
	payment_intent_id: string;
}

export interface CancelPaymentIntentParams {
	payment_intent_id: string;
}

interface UsePaymentIntentOperationsResult {
	createPaymentIntent: (
		params: CreatePaymentIntentParams,
	) => Promise<{ success: boolean; payment_intent_id?: string; error?: string }>;
	capturePaymentIntent: (
		params: CapturePaymentIntentParams,
	) => Promise<{ success: boolean; error?: string }>;
	cancelPaymentIntent: (
		params: CancelPaymentIntentParams,
	) => Promise<{ success: boolean; error?: string }>;
	loading: {
		create: boolean;
		capture: boolean;
		cancel: boolean;
	};
	error: string | null;
}

export function usePaymentIntentOperations(
	onSuccess?: {
		onCreate?: (paymentIntentId: string) => void;
		onCapture?: () => void;
		onCancel?: () => void;
	},
): UsePaymentIntentOperationsResult {
	const [loading, setLoading] = useState({
		create: false,
		capture: false,
		cancel: false,
	});
	const [error, setError] = useState<string | null>(null);

	const getAuthToken = useCallback(async () => {
		const {
			data: { session },
		} = await supabase.auth.getSession();
		if (!session?.access_token) {
			throw new Error("Not authenticated");
		}
		return session.access_token;
	}, []);

	const createPaymentIntent = useCallback(
		async (params: CreatePaymentIntentParams) => {
			setLoading((prev) => ({ ...prev, create: true }));
			setError(null);

			try {
				const token = await getAuthToken();

				const response = await fetch("/api/stripe/payment-intents/create", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${token}`,
					},
					body: JSON.stringify(params),
				});

				const data = await response.json();

				if (!response.ok) {
					throw new Error(data.error || "Failed to create payment intent");
				}

				if (onSuccess?.onCreate && data.payment_intent_id) {
					onSuccess.onCreate(data.payment_intent_id);
				}

				return {
					success: true,
					payment_intent_id: data.payment_intent_id,
				};
			} catch (err: any) {
				logger.error("Error creating payment intent:", err);
				const errorMessage = err.message || "Failed to create payment intent";
				setError(errorMessage);
				return {
					success: false,
					error: errorMessage,
				};
			} finally {
				setLoading((prev) => ({ ...prev, create: false }));
			}
		},
		[getAuthToken, onSuccess],
	);

	const capturePaymentIntent = useCallback(
		async (params: CapturePaymentIntentParams) => {
			setLoading((prev) => ({ ...prev, capture: true }));
			setError(null);

			try {
				const token = await getAuthToken();

				const response = await fetch("/api/stripe/payment-intents/capture", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${token}`,
					},
					body: JSON.stringify(params),
				});

				const data = await response.json();

				if (!response.ok) {
					throw new Error(data.error || "Failed to capture payment intent");
				}

				if (onSuccess?.onCapture) {
					onSuccess.onCapture();
				}

				return { success: true };
			} catch (err: any) {
				logger.error("Error capturing payment intent:", err);
				const errorMessage = err.message || "Failed to capture payment intent";
				setError(errorMessage);
				return {
					success: false,
					error: errorMessage,
				};
			} finally {
				setLoading((prev) => ({ ...prev, capture: false }));
			}
		},
		[getAuthToken, onSuccess],
	);

	const cancelPaymentIntent = useCallback(
		async (params: CancelPaymentIntentParams) => {
			setLoading((prev) => ({ ...prev, cancel: true }));
			setError(null);

			try {
				const token = await getAuthToken();

				const response = await fetch("/api/stripe/payment-intents/cancel", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${token}`,
					},
					body: JSON.stringify(params),
				});

				const data = await response.json();

				if (!response.ok) {
					throw new Error(data.error || "Failed to cancel payment intent");
				}

				if (onSuccess?.onCancel) {
					onSuccess.onCancel();
				}

				return { success: true };
			} catch (err: any) {
				logger.error("Error canceling payment intent:", err);
				const errorMessage = err.message || "Failed to cancel payment intent";
				setError(errorMessage);
				return {
					success: false,
					error: errorMessage,
				};
			} finally {
				setLoading((prev) => ({ ...prev, cancel: false }));
			}
		},
		[getAuthToken, onSuccess],
	);

	return {
		createPaymentIntent,
		capturePaymentIntent,
		cancelPaymentIntent,
		loading,
		error,
	};
}

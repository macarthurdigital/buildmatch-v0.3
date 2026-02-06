"use client";

import {
	CardElement,
	Elements,
	useElements,
	useStripe,
} from "@stripe/react-stripe-js";
import { Loader2, CreditCard } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { getStripe } from "@/lib/stripe/client";
import type { Stripe, StripeElementsOptions } from "@stripe/stripe-js";

interface PaymentMethodFormProps {
	onSuccess?: () => void;
	onCancel?: () => void;
}

interface PaymentMethodFormInnerProps extends PaymentMethodFormProps {
	clientSecret: string;
}

function PaymentMethodFormInner({
	onSuccess,
	onCancel,
	clientSecret,
}: PaymentMethodFormInnerProps) {
	const { refreshProfile } = useAuth();
	const stripe = useStripe();
	const elements = useElements();
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!stripe || !elements) {
			setError("Stripe not loaded. Please refresh the page.");
			return;
		}

		setLoading(true);
		setError(null);

		try {
			// Get card element
			const cardElement = elements.getElement(CardElement);
			if (!cardElement) {
				throw new Error("Card element not found");
			}

			// Get session token
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			if (!clientSecret) {
				throw new Error("Setup intent not initialized");
			}

			// Confirm setup intent with card using the client_secret from initialization
			const { error: confirmError, setupIntent } =
				await stripe.confirmCardSetup(clientSecret, {
					payment_method: {
						card: cardElement,
					},
				});

			if (confirmError) {
				throw new Error(confirmError.message || "Failed to confirm card setup");
			}

			if (!setupIntent.payment_method) {
				throw new Error("No payment method returned from setup intent");
			}

			// Attach payment method
			const attachResponse = await fetch(
				"/api/stripe/payment-methods/attach",
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${session.access_token}`,
					},
					body: JSON.stringify({
						payment_method_id: setupIntent.payment_method,
					}),
				},
			);

			if (!attachResponse.ok) {
				const errorData = await attachResponse.json();
				throw new Error(errorData.error || "Failed to attach payment method");
			}

			toast({
				title: "Success",
				description: "Payment method added successfully",
			});

			await refreshProfile();

			if (onSuccess) {
				onSuccess();
			}
		} catch (err: any) {
			logger.error("Error adding payment method:", err);
			setError(err.message || "Failed to add payment method");
			toast({
				title: "Error",
				description: err.message || "Failed to add payment method",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<CreditCard className="h-5 w-5" />
					Add Payment Method
				</CardTitle>
				<CardDescription>
					Add a card to pay for milestone payments
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="rounded-lg border p-4">
						<CardElement
							options={{
								style: {
									base: {
										fontSize: "16px",
										color: "#424770",
										"::placeholder": {
											color: "#aab7c4",
										},
									},
									invalid: {
										color: "#9e2146",
									},
								},
							}}
						/>
					</div>

					{error && (
						<div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
							{error}
						</div>
					)}

					<div className="flex gap-2">
						<Button type="submit" disabled={loading || !stripe}>
							{loading ? (
								<>
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									Adding...
								</>
							) : (
								"Add Card"
							)}
						</Button>
						{onCancel && (
							<Button type="button" variant="outline" onClick={onCancel}>
								Cancel
							</Button>
						)}
					</div>
				</form>
			</CardContent>
		</Card>
	);
}

export default function PaymentMethodForm(props: PaymentMethodFormProps) {
	const [stripeInstance, setStripeInstance] = useState<Stripe | null>(null);
	const [clientSecret, setClientSecret] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		async function initialize() {
			try {
				const stripe = await getStripe();
				if (!stripe) {
					throw new Error("Stripe not available");
				}
				setStripeInstance(stripe);

				// Get setup intent client secret
				const {
					data: { session },
				} = await supabase.auth.getSession();

				if (!session?.access_token) {
					throw new Error("Not authenticated");
				}

				const response = await fetch(
					"/api/stripe/payment-methods/create-setup-intent",
					{
						method: "POST",
						headers: {
							Authorization: `Bearer ${session.access_token}`,
						},
					},
				);

				if (!response.ok) {
					const errorData = await response.json();
					throw new Error(errorData.error || "Failed to create setup intent");
				}

				const { client_secret } = await response.json();
				setClientSecret(client_secret);
			} catch (error: any) {
				logger.error("Error initializing Stripe:", error);
				toast({
					title: "Error",
					description: error.message || "Failed to initialize payment form",
					variant: "destructive",
				});
			} finally {
				setLoading(false);
			}
		}

		initialize();
	}, []);

	if (loading || !stripeInstance || !clientSecret) {
		return (
			<Card>
				<CardContent className="flex items-center justify-center py-8">
					<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
				</CardContent>
			</Card>
		);
	}

	const options: StripeElementsOptions = {
		clientSecret,
		appearance: {
			theme: "stripe",
		},
	};

	return (
		<Elements stripe={stripeInstance || null} options={options}>
			<PaymentMethodFormInner
				onSuccess={props.onSuccess}
				onCancel={props.onCancel}
				clientSecret={clientSecret}
			/>
		</Elements>
	);
}

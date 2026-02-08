"use client";

import {
	AuBankAccountElement,
	CardElement,
	Elements,
	useElements,
	useStripe,
} from "@stripe/react-stripe-js";
import { Loader2, CreditCard, Landmark } from "lucide-react";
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

export type PaymentMethodType = "card" | "au_becs_debit";

interface PaymentMethodFormProps {
	methodType?: PaymentMethodType;
	onSuccess?: () => void;
	onCancel?: () => void;
}

interface PaymentMethodFormInnerProps extends PaymentMethodFormProps {
	clientSecret: string;
	methodType: PaymentMethodType;
}

function PaymentMethodFormInner({
	onSuccess,
	onCancel,
	clientSecret,
	methodType,
}: PaymentMethodFormInnerProps) {
	const { refreshProfile, profile, session } = useAuth();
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
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			if (!clientSecret) {
				throw new Error("Setup intent not initialized");
			}

			let paymentMethodId: string;

			if (methodType === "card") {
				const cardElement = elements.getElement(CardElement);
				if (!cardElement) {
					throw new Error("Card element not found");
				}
				const { error: confirmError, setupIntent } =
					await stripe.confirmCardSetup(clientSecret, {
						payment_method: { card: cardElement },
					});
				if (confirmError) {
					throw new Error(confirmError.message || "Failed to confirm card setup");
				}
				if (!setupIntent.payment_method) {
					throw new Error("No payment method returned from setup intent");
				}
				paymentMethodId =
					typeof setupIntent.payment_method === "string"
						? setupIntent.payment_method
						: setupIntent.payment_method.id;
			} else {
				const bankElement = elements.getElement(AuBankAccountElement);
				if (!bankElement) {
					throw new Error("Bank account element not found");
				}
				const name =
					profile?.full_name ||
					(session?.user?.user_metadata?.full_name as string | undefined) ||
					"";
				const email =
					profile?.email ||
					(session?.user?.email as string | undefined) ||
					"";
				const { error: confirmError, setupIntent } =
					await stripe.confirmAuBecsDebitSetup(clientSecret, {
						payment_method: {
							au_becs_debit: bankElement,
							billing_details: { name, email },
						},
					});
				if (confirmError) {
					throw new Error(
						confirmError.message || "Failed to confirm bank account setup",
					);
				}
				if (!setupIntent.payment_method) {
					throw new Error("No payment method returned from setup intent");
				}
				paymentMethodId =
					typeof setupIntent.payment_method === "string"
						? setupIntent.payment_method
						: setupIntent.payment_method.id;
			}

			const attachResponse = await fetch(
				"/api/stripe/payment-methods/attach",
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${session.access_token}`,
					},
					body: JSON.stringify({ payment_method_id: paymentMethodId }),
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
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : "Failed to add payment method";
			logger.error("Error adding payment method:", err);
			setError(message);
			toast({
				title: "Error",
				description: message,
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const isCard = methodType === "card";
	const title = isCard ? "Add card" : "Add bank account";
	const description = isCard
		? "Add a card to pay for milestone payments"
		: "Add an Australian bank account (BECS) to pay for milestone payments";
	const submitLabel = isCard ? "Add card" : "Add bank account";

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					{isCard ? (
						<CreditCard className="h-5 w-5" />
					) : (
						<Landmark className="h-5 w-5" />
					)}
					{title}
				</CardTitle>
				<CardDescription>{description}</CardDescription>
			</CardHeader>
			<CardContent>
				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="rounded-lg border p-4">
						{isCard ? (
							<CardElement
								options={{
									style: {
										base: {
											fontSize: "16px",
											color: "#424770",
											"::placeholder": { color: "#aab7c4" },
										},
										invalid: { color: "#9e2146" },
									},
								}}
							/>
						) : (
							<AuBankAccountElement />
						)}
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
								submitLabel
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

export default function PaymentMethodForm({
	methodType = "card",
	onSuccess,
	onCancel,
}: PaymentMethodFormProps) {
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
							"Content-Type": "application/json",
							Authorization: `Bearer ${session.access_token}`,
						},
						body: JSON.stringify({ payment_method_type: methodType }),
					},
				);

				if (!response.ok) {
					const errorData = await response.json();
					throw new Error(errorData.error || "Failed to create setup intent");
				}

				const { client_secret } = await response.json();
				setClientSecret(client_secret);
			} catch (error: unknown) {
				logger.error("Error initializing Stripe:", error);
				toast({
					title: "Error",
					description:
						error instanceof Error
							? error.message
							: "Failed to initialize payment form",
					variant: "destructive",
				});
			} finally {
				setLoading(false);
			}
		}

		initialize();
	}, [methodType]);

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
				onSuccess={onSuccess}
				onCancel={onCancel}
				clientSecret={clientSecret}
				methodType={methodType}
			/>
		</Elements>
	);
}

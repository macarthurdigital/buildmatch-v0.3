/**
 * POST /api/stripe/payment-methods/attach
 *
 * Attaches a payment method (from a completed SetupIntent) to the builder's Stripe Customer
 * and stores it in the payment_methods table. Sets as default if it's the first payment method.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST body: { payment_method_id: string }
 * Response:
 *   - 200: { success: true, payment_method: { id: string, stripe_payment_method_id: string, type: string, is_default: boolean, last4?: string, brand?: string } }
 *   - 400: { error: "payment_method_id is required" }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can attach payment methods" }
 *   - 404: { error: "Profile not found" }
 *   - 500: { error: "Failed to attach payment method", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/server";
import {
	getAuthenticatedUser,
	getEmailFromRequest,
} from "@/lib/stripe/auth";
import { ensureBuilderStripeCustomer } from "@/lib/stripe/ensure-builder-customer";

export async function POST(req: NextRequest) {
	try {
		const body = await req.json();
		const { payment_method_id } = body;

		if (!payment_method_id || typeof payment_method_id !== "string") {
			return NextResponse.json(
				{ error: "payment_method_id is required" },
				{ status: 400 },
			);
		}

		const { profile, admin, userId } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
			selectFields: ["stripe_customer_id"],
		});

		// Ensure Stripe Customer exists (creates if missing and updates profile)
		const { customerId } = await ensureBuilderStripeCustomer({
			admin,
			profile,
			userId,
			email: getEmailFromRequest(req),
		});

		// Attach payment method to customer
		// customerId is guaranteed to be a string by ensureBuilderStripeCustomer
		await stripe.paymentMethods.attach(payment_method_id, {
			customer: customerId as string,
		});

		// Retrieve payment method details
		const paymentMethod = await stripe.paymentMethods.retrieve(payment_method_id);

		// Check if this is the first payment method
		const { data: existingMethods } = await (admin
			.from("payment_methods") as any)
			.select("id")
			.eq("profile_id", profile.id);

		const isDefault = !existingMethods || existingMethods.length === 0;

		// If this is default, unset other defaults
		if (isDefault) {
			await (admin.from("payment_methods") as any)
				.update({ is_default: false } as any)
				.eq("profile_id", profile.id);
		}

		// Store payment method in database
		const { data: storedMethod, error: insertError } = await (admin
			.from("payment_methods") as any)
			.insert({
				profile_id: profile.id,
				stripe_payment_method_id: payment_method_id,
				type: paymentMethod.type,
				is_default: isDefault,
				last4:
					paymentMethod.type === "card" && paymentMethod.card
						? paymentMethod.card.last4
						: null,
				brand:
					paymentMethod.type === "card" && paymentMethod.card
						? paymentMethod.card.brand
						: null,
				exp_month:
					paymentMethod.type === "card" && paymentMethod.card
						? paymentMethod.card.exp_month
						: null,
				exp_year:
					paymentMethod.type === "card" && paymentMethod.card
						? paymentMethod.card.exp_year
						: null,
			} as any)
			.select()
			.single();

		if (insertError) {
			console.error("Error storing payment method:", insertError);
			// Try to detach payment method if database insert fails
			try {
				await stripe.paymentMethods.detach(payment_method_id);
			} catch (detachError) {
				console.error("Error detaching payment method:", detachError);
			}
			return NextResponse.json(
				{ error: "Failed to store payment method" },
				{ status: 500 },
			);
		}

		// Update profile default_payment_method_id if this is default
		// Store the Stripe payment method ID (consistent with set-default route and job page verification)
		if (isDefault && storedMethod) {
			await ((admin.from("profiles") as any)
				.update({
					default_payment_method_id: payment_method_id,
					updated_at: new Date().toISOString(),
				} as Record<string, unknown>) as any)
				.eq("id", profile.id);
		}

		return NextResponse.json({
			success: true,
			payment_method: {
				id: (storedMethod as any)?.id,
				stripe_payment_method_id: payment_method_id,
				type: paymentMethod.type,
				is_default: isDefault,
				last4:
					paymentMethod.type === "card" && paymentMethod.card
						? paymentMethod.card.last4
						: null,
				brand:
					paymentMethod.type === "card" && paymentMethod.card
						? paymentMethod.card.brand
						: null,
			},
		});
	} catch (error: any) {
		// If error is already a NextResponse (from getAuthenticatedUser or ensureBuilderStripeCustomer), return it
		if (error instanceof NextResponse) {
			return error;
		}
		console.error("Error attaching payment method:", error);
		return NextResponse.json(
			{
				error: "Failed to attach payment method",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

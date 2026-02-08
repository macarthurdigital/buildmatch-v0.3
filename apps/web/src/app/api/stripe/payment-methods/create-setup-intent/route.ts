/**
 * POST /api/stripe/payment-methods/create-setup-intent
 *
 * Creates a Stripe SetupIntent for collecting a payment method from the authenticated builder.
 * Ensures a Stripe Customer exists (creates one if needed) and returns the client_secret
 * for use with Stripe Elements on the frontend.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST body optional: { payment_method_type?: "card" | "au_becs_debit" } (default "card")
 * Response:
 *   - 200: { success: true, client_secret: string }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can create setup intents" }
 *   - 404: { error: "Profile not found" }
 *   - 500: { error: "Failed to create setup intent", details?: string }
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
		const { profile, admin, userId } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
			selectFields: ["stripe_customer_id"],
		});

		// Ensure Stripe Customer exists and profile is updated
		const { customerId } = await ensureBuilderStripeCustomer({
			admin,
			profile,
			userId,
			email: getEmailFromRequest(req),
		});

		const body = await req.json().catch(() => ({}));
		const paymentMethodType =
			body?.payment_method_type === "au_becs_debit" ? "au_becs_debit" : "card";

		// Create SetupIntent with requested type (card or BECS)
		const setupIntent = await stripe.setupIntents.create({
			customer: customerId,
			payment_method_types: [paymentMethodType],
		});

		return NextResponse.json({
			success: true,
			client_secret: setupIntent.client_secret,
		});
	} catch (error: any) {
		// If error is already a NextResponse (from getAuthenticatedUser), return it
		if (error instanceof NextResponse) {
			return error;
		}
		console.error("Error creating setup intent:", error);
		return NextResponse.json(
			{
				error: "Failed to create or link payment account. Please try again.",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

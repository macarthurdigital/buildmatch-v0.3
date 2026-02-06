/**
 * Shared helper to ensure a builder profile has a valid Stripe Customer ID
 *
 * This helper guarantees that:
 * 1. A Stripe Customer exists for the builder (creates one if missing)
 * 2. The profile.stripe_customer_id is updated in the database
 * 3. Profile update failures are detected and handled
 *
 * Used by:
 * - create-setup-intent route
 * - attach payment method route
 * - customers/create route (optional)
 *
 * @throws Error if profile update fails after creating Stripe customer
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { stripe } from "./server";

export interface EnsureBuilderStripeCustomerParams {
	/** Supabase admin client */
	admin: SupabaseClient;
	/** Builder profile with id and optional stripe_customer_id */
	profile: {
		id: string;
		stripe_customer_id?: string | null;
	};
	/** User ID from auth */
	userId: string;
	/** Optional email for Stripe customer creation */
	email?: string;
}

export interface EnsureBuilderStripeCustomerResult {
	/** Stripe Customer ID */
	customerId: string;
}

/**
 * Ensures a builder has a Stripe Customer and that the profile is updated with the customer ID.
 * Creates a new Stripe Customer if needed, verifies existing customers, and always checks
 * that the profile update succeeds.
 *
 * @param params - Builder profile, admin client, user ID, and optional email
 * @returns Promise resolving to customer ID
 * @throws Error if profile update fails (with Stripe customer cleanup attempted)
 */
export async function ensureBuilderStripeCustomer(
	params: EnsureBuilderStripeCustomerParams,
): Promise<EnsureBuilderStripeCustomerResult> {
	const { admin, profile, userId, email } = params;
	let customerId: string | null | undefined = profile.stripe_customer_id;
	let newlyCreatedCustomerId: string | null = null;

	// If customer ID exists, verify it still exists in Stripe
	if (customerId) {
		try {
			await stripe.customers.retrieve(customerId);
			// Customer exists, return it
			return { customerId };
		} catch (error: any) {
			if (error.code === "resource_missing") {
				// Customer doesn't exist in Stripe, need to create new one
				customerId = null;
			} else {
				// Other error (network, auth, etc.) - rethrow
				throw error;
			}
		}
	}

	// Create new Stripe Customer
	const customer = await stripe.customers.create({
		email: email || undefined,
		metadata: {
			profile_id: profile.id,
			user_id: userId,
		},
	});

	customerId = customer.id;
	newlyCreatedCustomerId = customer.id;

	// Update profile with customer ID - THIS IS CRITICAL AND MUST BE CHECKED
	const { error: updateError } = await admin
		.from("profiles")
		.update({
			stripe_customer_id: customerId,
			updated_at: new Date().toISOString(),
		})
		.eq("id", profile.id);

	if (updateError) {
		console.error(
			`Failed to update profile ${profile.id} with stripe_customer_id ${customerId}:`,
			updateError,
		);

		// Try to clean up the Stripe customer we just created
		if (newlyCreatedCustomerId) {
			try {
				await stripe.customers.del(newlyCreatedCustomerId);
				console.log(
					`Cleaned up orphaned Stripe customer ${newlyCreatedCustomerId}`,
				);
			} catch (deleteError) {
				console.error(
					`Failed to delete orphaned Stripe customer ${newlyCreatedCustomerId}:`,
					deleteError,
				);
			}
		}

		// Throw error so caller can return 500
		throw new Error(
			`Failed to save Stripe customer to profile: ${updateError.message}`,
		);
	}

	return { customerId };
}

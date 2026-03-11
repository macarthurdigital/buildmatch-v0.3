/**
 * GET /api/stripe/connect/account-status
 *
 * Fetches the current status of the authenticated subcontractor's Stripe Express account.
 * Updates local database with latest status from Stripe and returns account details.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: GET (no query params)
 * Response:
 *   - 200: { exists: boolean, stripe_account_id?: string, onboarding_status?: string, charges_enabled?: boolean, payouts_enabled?: boolean, details_submitted?: boolean, email?: string, country?: string, error?: string }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 404: { error: "Profile not found" }
 *   - 500: { error: "Failed to check account status", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { stripe } from "@/lib/stripe/server";
import { isSupabaseConnectionTimeout } from "@/lib/supabase-api";

export async function GET(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req);

		const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

		// Get Stripe account from database (retry once on transient Supabase timeouts)
		let stripeAccount: any | null = null;
		let accountError: unknown = null;
		for (let attempt = 0; attempt < 2; attempt++) {
			const res = await (admin as any)
				.from("stripe_accounts")
				.select("*")
				.eq("profile_id", profile.id)
				.maybeSingle();

			stripeAccount = res.data as any;
			accountError = res.error;

			if (!accountError) break;
			if (!isSupabaseConnectionTimeout(accountError) || attempt === 1) break;

			console.warn(
				"Transient Supabase error fetching stripe_accounts; retrying once",
				accountError,
			);
			await sleep(250);
		}

		if (accountError) {
			console.error("Error fetching Stripe account:", accountError);
			return NextResponse.json(
				{ error: "Failed to fetch Stripe account" },
				{ status: 500 },
			);
		}

		if (!stripeAccount) {
			return NextResponse.json({
				exists: false,
				onboarding_status: null,
			});
		}

		// Fetch latest account status from Stripe
		try {
			const account = await stripe.accounts.retrieve(
				stripeAccount.stripe_account_id,
			);

			// Determine onboarding status based on Stripe account state
			let onboardingStatus:
				| "pending"
				| "in_progress"
				| "complete"
				| "rejected" = stripeAccount.onboarding_status as any;

			if (account.details_submitted && account.charges_enabled) {
				onboardingStatus = "complete";
			} else if (account.details_submitted && !account.charges_enabled) {
				onboardingStatus = "in_progress";
			}

			// Update database with latest status
			await (admin as any)
				.from("stripe_accounts")
				.update({
					charges_enabled: account.charges_enabled || false,
					payouts_enabled: account.payouts_enabled || false,
					details_submitted: account.details_submitted || false,
					onboarding_status: onboardingStatus,
					email: account.email || null,
					country: account.country || null,
					updated_at: new Date().toISOString(),
				})
				.eq("id", stripeAccount.id);

			return NextResponse.json({
				exists: true,
				stripe_account_id: account.id,
				onboarding_status: onboardingStatus,
				charges_enabled: account.charges_enabled || false,
				payouts_enabled: account.payouts_enabled || false,
				details_submitted: account.details_submitted || false,
				email: account.email || null,
				country: account.country || null,
			});
		} catch (stripeError: any) {
			console.error("Error fetching account from Stripe:", stripeError);
			// Return database status if Stripe fetch fails
			return NextResponse.json({
				exists: true,
				stripe_account_id: stripeAccount.stripe_account_id,
				onboarding_status: stripeAccount.onboarding_status,
				charges_enabled: stripeAccount.charges_enabled,
				payouts_enabled: stripeAccount.payouts_enabled,
				details_submitted: stripeAccount.details_submitted,
				email: stripeAccount.email,
				country: stripeAccount.country,
				error: "Could not fetch latest status from Stripe",
			});
		}
	} catch (error: any) {
		// If error is already a NextResponse (from getAuthenticatedUser), return it
		if (error instanceof NextResponse) {
			return error;
		}
		console.error("Error checking account status:", error);
		return NextResponse.json(
			{
				error: "Failed to check account status",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

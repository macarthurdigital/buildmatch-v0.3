/**
 * POST /api/stripe/connect/create-onboarding-link
 *
 * Generates a Stripe-hosted onboarding link for the authenticated subcontractor's Express account.
 * The user will be redirected to Stripe to complete their account setup.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST (no body required)
 * Response:
 *   - 200: { success: true, url: string }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 404: { error: "Stripe account not found. Please create an account first." }
 *   - 500: { error: "Failed to create onboarding link", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req);

		// Get Stripe account
		const { data: stripeAccountData, error: accountError } = (await admin
			.from("stripe_accounts")
			.select("*")
			.eq("profile_id", profile.id)
			.maybeSingle()) as {
			data: { stripe_account_id: string; onboarding_status: string } | null;
			error: any;
		};

		if (accountError || !stripeAccountData) {
			return NextResponse.json(
				{ error: "Stripe account not found. Please create an account first." },
				{ status: 404 },
			);
		}

		// Create AccountLink for onboarding
		const accountLink = await stripe.accountLinks.create({
			account: stripeAccountData.stripe_account_id,
			refresh_url: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001"}/subcontractor/profile?stripe_refresh=true`,
			return_url: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001"}/subcontractor/profile?stripe_return=true`,
			type: "account_onboarding",
		});

		// Update onboarding link in database
		const { error: updateError } = await (admin
			.from("stripe_accounts") as any)
			.update({
				onboarding_link: accountLink.url,
				onboarding_status: "in_progress",
				updated_at: new Date().toISOString(),
			} as any)
			.eq("profile_id", profile.id);

		if (updateError) {
			console.error("Error updating onboarding link:", updateError);
			// Continue anyway - the link was created successfully
		}

		return NextResponse.json({
			success: true,
			url: accountLink.url,
		});
	} catch (error: any) {
		// If error is already a NextResponse (from getAuthenticatedUser), return it
		if (error instanceof NextResponse) {
			return error;
		}
		console.error("Error creating onboarding link:", error);
		return NextResponse.json(
			{
				error: "Failed to create onboarding link",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

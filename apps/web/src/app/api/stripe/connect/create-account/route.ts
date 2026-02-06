/**
 * POST /api/stripe/connect/create-account
 *
 * Creates a Stripe Express account for the authenticated subcontractor.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST (no body required)
 * Response:
 *   - 200: { success: true, stripe_account_id: string }
 *   - 400: { error: "Stripe account already exists", stripe_account_id?: string }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only subcontractors can create Stripe accounts" }
 *   - 404: { error: "Profile not found" }
 *   - 500: { error: "Failed to create Stripe account", details?: string }
 */

import { type NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin, userId } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		// Check if account already exists
		const { data: existingAccount } = await admin
			.from("stripe_accounts")
			.select("id, stripe_account_id")
			.eq("profile_id", profile.id)
			.maybeSingle();

		if (existingAccount) {
			return NextResponse.json(
				{
					error: "Stripe account already exists",
					stripe_account_id: existingAccount.stripe_account_id,
				},
				{ status: 400 },
			);
		}

		// Get email from JWT payload for account creation
		const auth = req.headers.get("Authorization") || "";
		const jwtMatch = auth.match(/^Bearer\s+(.+)$/i);
		let email: string | undefined;
		if (jwtMatch?.[1]) {
			try {
				const parts = jwtMatch[1].split(".");
				if (parts.length === 3) {
					const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
					const decoded = atob(payload);
					const jwtPayload = JSON.parse(decoded);
					email = jwtPayload.email;
				}
			} catch {
				// Ignore JWT decode errors, email is optional
			}
		}

		// Create Stripe Express account
		const account = await stripe.accounts.create({
			type: "express",
			country: "AU", // Australia
			email: email || undefined,
			capabilities: {
				card_payments: { requested: true },
				transfers: { requested: true },
			},
		});

		// Store account in database
		const { error: insertError } = await admin
			.from("stripe_accounts")
			.insert({
				profile_id: profile.id,
				stripe_account_id: account.id,
				onboarding_status: "pending",
				charges_enabled: account.charges_enabled || false,
				payouts_enabled: account.payouts_enabled || false,
				details_submitted: account.details_submitted || false,
				email: account.email || null,
				country: account.country || null,
			});

		if (insertError) {
			console.error("Error storing Stripe account:", insertError);
			// Try to delete the Stripe account if database insert fails
			try {
				await stripe.accounts.del(account.id);
			} catch (deleteError) {
				console.error("Error deleting Stripe account:", deleteError);
			}
			return NextResponse.json(
				{ error: "Failed to store Stripe account" },
				{ status: 500 },
			);
		}

		return NextResponse.json({
			success: true,
			stripe_account_id: account.id,
		});
	} catch (error: any) {
		// If error is already a NextResponse (from getAuthenticatedUser), return it
		if (error instanceof NextResponse) {
			return error;
		}
		console.error("Error creating Stripe account:", error);
		return NextResponse.json(
			{
				error: "Failed to create Stripe account",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

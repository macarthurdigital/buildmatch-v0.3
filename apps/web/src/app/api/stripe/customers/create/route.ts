/**
 * POST /api/stripe/customers/create
 *
 * Creates or retrieves a Stripe Customer for the authenticated builder.
 * If a customer already exists, verifies it still exists in Stripe and returns it.
 * Stores stripe_customer_id in the profiles table.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST (no body required)
 * Response:
 *   - 200: { success: true, stripe_customer_id: string, created: boolean }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can create Stripe customers" }
 *   - 404: { error: "Profile not found" }
 *   - 500: { error: "Failed to create Stripe customer", details?: string }
 */

import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/server";
import {
	createFetchWithTimeout,
	isSupabaseConnectionTimeout,
} from "@/lib/supabase-api";

const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function getBearerToken(req: NextRequest): string | null {
	const auth = req.headers.get("Authorization") || "";
	const match = auth.match(/^Bearer\s+(.+)$/i);
	return match?.[1] ?? null;
}

function decodeJwtPayload(
	jwt: string,
): { sub?: string; email?: string } | null {
	try {
		const parts = jwt.split(".");
		if (parts.length !== 3) return null;
		const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
		const decoded = atob(payload);
		return JSON.parse(decoded);
	} catch {
		return null;
	}
}

export async function POST(req: NextRequest) {
	try {
		if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
			return NextResponse.json(
				{ error: "Server misconfigured" },
				{ status: 500 },
			);
		}

		const jwt = getBearerToken(req);
		if (!jwt) {
			return NextResponse.json(
				{ error: "Missing Authorization bearer token" },
				{ status: 401 },
			);
		}

		const jwtPayload = decodeJwtPayload(jwt);
		if (!jwtPayload?.sub) {
			return NextResponse.json({ error: "Invalid JWT" }, { status: 401 });
		}

		const userId = jwtPayload.sub;

		const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
			auth: {
				persistSession: false,
				autoRefreshToken: false,
			},
			db: {
				schema: "public",
			},
			global: {
				fetch: createFetchWithTimeout(),
				headers: {
					apikey: SUPABASE_SERVICE_ROLE_KEY,
				},
			},
		});

		// Get user's profile and verify they are a builder
		const { data: profile, error: profileError } = await admin
			.from("profiles")
			.select("id, role, email, full_name, stripe_customer_id")
			.eq("user_id", userId)
			.maybeSingle();

		if (profileError) {
			console.error("Error fetching profile:", profileError);
			return NextResponse.json(
				{ error: "Failed to fetch profile" },
				{ status: 500 },
			);
		}

		if (!profile) {
			return NextResponse.json({ error: "Profile not found" }, { status: 404 });
		}

		if (profile.role !== "builder") {
			return NextResponse.json(
				{ error: "Only builders can create Stripe customers" },
				{ status: 403 },
			);
		}

		// If customer already exists, verify it still exists in Stripe
		if (profile.stripe_customer_id) {
			try {
				const existingCustomer = await stripe.customers.retrieve(
					profile.stripe_customer_id,
				);

				// If customer exists and is not deleted, return it
				if (existingCustomer && !existingCustomer.deleted) {
					return NextResponse.json({
						success: true,
						stripe_customer_id: existingCustomer.id,
						created: false,
					});
				}
			} catch (error: any) {
				// If customer doesn't exist in Stripe, continue to create new one
				if (error.code !== "resource_missing") {
					console.error("Error checking existing customer:", error);
				}
			}
		}

		// Create new Stripe Customer
		const customer = await stripe.customers.create({
			email: profile.email || jwtPayload.email || undefined,
			name: profile.full_name || undefined,
			metadata: {
				profile_id: profile.id,
				user_id: userId,
			},
		});

		// Update profile with customer ID
		const { error: updateError } = await admin
			.from("profiles")
			.update({
				stripe_customer_id: customer.id,
				updated_at: new Date().toISOString(),
			})
			.eq("id", profile.id);

		if (updateError) {
			console.error("Error updating profile with customer ID:", updateError);
			// Try to delete the customer if database update fails
			try {
				await stripe.customers.del(customer.id);
			} catch (deleteError) {
				console.error("Error deleting Stripe customer:", deleteError);
			}
			return NextResponse.json(
				{ error: "Failed to store customer ID" },
				{ status: 500 },
			);
		}

		return NextResponse.json({
			success: true,
			stripe_customer_id: customer.id,
			created: true,
		});
	} catch (error: any) {
		console.error("Error creating Stripe customer:", error);
		return NextResponse.json(
			{
				error: "Failed to create Stripe customer",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

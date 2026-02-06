/**
 * POST /api/stripe/payment-methods/set-default
 *
 * Sets a payment method as the default for the authenticated builder.
 * Updates the payment_methods table and profiles.default_payment_method_id.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: POST body: { payment_method_id: string } (UUID of payment_methods.id)
 * Response:
 *   - 200: { success: true }
 *   - 400: { error: "payment_method_id is required" }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can set default payment method" }
 *   - 404: { error: "Profile not found" | "Payment method not found" }
 *   - 500: { error: "Failed to set default payment method", details?: string }
 */

import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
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

		const body = await req.json();
		const { payment_method_id } = body;

		if (!payment_method_id || typeof payment_method_id !== "string") {
			return NextResponse.json(
				{ error: "payment_method_id is required" },
				{ status: 400 },
			);
		}

		// Get user's profile
		const { data: profile, error: profileError } = await admin
			.from("profiles")
			.select("id, role")
			.eq("user_id", userId)
			.maybeSingle();

		if (profileError || !profile) {
			return NextResponse.json(
				{ error: "Profile not found" },
				{ status: 404 },
			);
		}

		if (profile.role !== "builder") {
			return NextResponse.json(
				{ error: "Only builders can set default payment method" },
				{ status: 403 },
			);
		}

		// Verify payment method belongs to user
		const { data: paymentMethod, error: methodError } = await admin
			.from("payment_methods")
			.select("id, stripe_payment_method_id")
			.eq("id", payment_method_id)
			.eq("profile_id", profile.id)
			.maybeSingle();

		if (methodError || !paymentMethod) {
			return NextResponse.json(
				{ error: "Payment method not found" },
				{ status: 404 },
			);
		}

		// Unset all defaults
		await admin
			.from("payment_methods")
			.update({ is_default: false })
			.eq("profile_id", profile.id);

		// Set this one as default
		await admin
			.from("payment_methods")
			.update({ is_default: true })
			.eq("id", payment_method_id);

		// Update profile default_payment_method_id
		await admin
			.from("profiles")
			.update({
				default_payment_method_id: paymentMethod.stripe_payment_method_id,
				updated_at: new Date().toISOString(),
			})
			.eq("id", profile.id);

		return NextResponse.json({
			success: true,
		});
	} catch (error: any) {
		console.error("Error setting default payment method:", error);
		return NextResponse.json(
			{
				error: "Failed to set default payment method",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

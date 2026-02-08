/**
 * GET /api/stripe/payment-methods
 *
 * Lists all payment methods for the authenticated builder.
 * Returns formatted data including card details (last4, brand, expiry) and default status.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: GET (no query params)
 * Response:
 *   - 200: { success: true, payment_methods: Array<{ id: string, stripe_payment_method_id: string, type: string, is_default: boolean, last4?: string, brand?: string, exp_month?: number, exp_year?: number, created_at: string }> }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can view payment methods" }
 *   - 404: { error: "Profile not found" }
 *   - 500: { error: "Failed to list payment methods", details?: string }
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

export async function GET(req: NextRequest) {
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
				fetch: createFetchWithTimeout(30_000),
				headers: {
					apikey: SUPABASE_SERVICE_ROLE_KEY,
				},
			},
		});

		// Get user's profile
		const { data: profile, error: profileError } = await admin
			.from("profiles")
			.select("id, role")
			.eq("user_id", userId)
			.maybeSingle();

		if (profileError) {
			if (isSupabaseConnectionTimeout(profileError)) {
				return NextResponse.json(
					{ error: "Database temporarily unavailable. Please try again." },
					{ status: 503 },
				);
			}
			console.error("Error fetching profile:", profileError);
			return NextResponse.json(
				{ error: "Failed to load profile" },
				{ status: 500 },
			);
		}
		if (!profile) {
			return NextResponse.json(
				{ error: "Profile not found" },
				{ status: 404 },
			);
		}

		if (profile.role !== "builder") {
			return NextResponse.json(
				{ error: "Only builders can view payment methods" },
				{ status: 403 },
			);
		}

		// Get payment methods
		const { data: paymentMethods, error: methodsError } = await admin
			.from("payment_methods")
			.select("*")
			.eq("profile_id", profile.id)
			.order("created_at", { ascending: false });

		if (methodsError) {
			if (isSupabaseConnectionTimeout(methodsError)) {
				return NextResponse.json(
					{ error: "Database temporarily unavailable. Please try again." },
					{ status: 503 },
				);
			}
			console.error("Error fetching payment methods:", methodsError);
			return NextResponse.json(
				{ error: "Failed to fetch payment methods" },
				{ status: 500 },
			);
		}

		return NextResponse.json({
			success: true,
			payment_methods: paymentMethods || [],
		});
	} catch (error: unknown) {
		if (isSupabaseConnectionTimeout(error)) {
			return NextResponse.json(
				{ error: "Database temporarily unavailable. Please try again." },
				{ status: 503 },
			);
		}
		console.error("Error listing payment methods:", error);
		return NextResponse.json(
			{
				error: "Failed to list payment methods",
				details: error instanceof Error ? error.message : "Unknown error",
			},
			{ status: 500 },
		);
	}
}

/**
 * DELETE /api/stripe/payment-methods/[id]
 *
 * Deletes a payment method for the authenticated builder.
 * Detaches it from Stripe Customer and removes it from the database.
 * Cannot delete the only payment method. If deleting the default, sets another as default.
 *
 * Authentication: Requires Bearer token (Supabase JWT)
 * Request: DELETE (id in URL path - UUID of payment_methods.id)
 * Response:
 *   - 200: { success: true }
 *   - 400: { error: "Cannot delete the only payment method. Please add another payment method first." }
 *   - 401: { error: "Missing/Invalid Authorization bearer token" }
 *   - 403: { error: "Only builders can delete payment methods" }
 *   - 404: { error: "Profile not found" | "Payment method not found" }
 *   - 500: { error: "Failed to delete payment method", details?: string }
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

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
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
		const { id: paymentMethodId } = await params;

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

		// Get user's profile
		const { data: profile, error: profileError } = await admin
			.from("profiles")
			.select("id, role")
			.eq("user_id", userId)
			.maybeSingle();

		if (profileError || !profile) {
			return NextResponse.json({ error: "Profile not found" }, { status: 404 });
		}

		if (profile.role !== "builder") {
			return NextResponse.json(
				{ error: "Only builders can delete payment methods" },
				{ status: 403 },
			);
		}

		// Get payment method
		const { data: paymentMethod, error: methodError } = await admin
			.from("payment_methods")
			.select("id, stripe_payment_method_id, is_default")
			.eq("id", paymentMethodId)
			.eq("profile_id", profile.id)
			.maybeSingle();

		if (methodError || !paymentMethod) {
			return NextResponse.json(
				{ error: "Payment method not found" },
				{ status: 404 },
			);
		}

		// Check if this is the only payment method
		const { data: allMethods } = await admin
			.from("payment_methods")
			.select("id")
			.eq("profile_id", profile.id);

		if (allMethods && allMethods.length === 1) {
			return NextResponse.json(
				{
					error:
						"Cannot delete the only payment method. Please add another payment method first.",
				},
				{ status: 400 },
			);
		}

		// Detach from Stripe
		try {
			await stripe.paymentMethods.detach(
				paymentMethod.stripe_payment_method_id,
			);
		} catch (stripeError: any) {
			// If already detached, continue
			if (stripeError.code !== "resource_missing") {
				console.error(
					"Error detaching payment method from Stripe:",
					stripeError,
				);
			}
		}

		// Delete from database
		await admin.from("payment_methods").delete().eq("id", paymentMethodId);

		// If this was the default, set another one as default
		if (paymentMethod.is_default && allMethods && allMethods.length > 1) {
			const newDefault = allMethods.find((m) => m.id !== paymentMethodId);
			if (newDefault) {
				await admin
					.from("payment_methods")
					.update({ is_default: true })
					.eq("id", newDefault.id);

				const { data: newDefaultMethod } = await admin
					.from("payment_methods")
					.select("stripe_payment_method_id")
					.eq("id", newDefault.id)
					.single();

				if (newDefaultMethod) {
					await admin
						.from("profiles")
						.update({
							default_payment_method_id:
								newDefaultMethod.stripe_payment_method_id,
							updated_at: new Date().toISOString(),
						})
						.eq("id", profile.id);
				}
			}
		}

		return NextResponse.json({
			success: true,
		});
	} catch (error: any) {
		console.error("Error deleting payment method:", error);
		return NextResponse.json(
			{
				error: "Failed to delete payment method",
				details: error.message,
			},
			{ status: 500 },
		);
	}
}

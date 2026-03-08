/**
 * POST /api/stripe/subscriptions/cancel
 *
 * Schedules the builder's active subscription to cancel at period end.
 * Stripe will fire customer.subscription.updated; webhook syncs cancel_at_period_end to DB.
 *
 * Auth: Bearer token, builder role required.
 * Response: 200 { success: true, cancel_at: number | null } (Stripe Unix timestamp)
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { stripe } from "@/lib/stripe/server";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const { data: sub } = await admin
			.from("subscriptions")
			.select("id, stripe_subscription_id")
			.eq("profile_id", profile.id)
			.eq("status", "active")
			.in("plan_type", ["pro", "premium"])
			.order("current_period_end", { ascending: false })
			.limit(1)
			.maybeSingle();

		if (!sub?.stripe_subscription_id) {
			return NextResponse.json(
				{ error: "No active subscription found to cancel." },
				{ status: 404 },
			);
		}

		const subscription = await stripe.subscriptions.update(
			sub.stripe_subscription_id,
			{ cancel_at_period_end: true },
		);

		return NextResponse.json({
			success: true,
			cancel_at: subscription.cancel_at ?? null,
		});
	} catch (err: unknown) {
		if (err instanceof NextResponse) throw err;
		console.error("[subscriptions/cancel]", err);
		return NextResponse.json(
			{ error: (err as Error)?.message ?? "Failed to cancel subscription" },
			{ status: 500 },
		);
	}
}

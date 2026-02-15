/**
 * POST /api/stripe/subscriptions/checkout-session
 *
 * Creates a Stripe Checkout Session for builder subscription (Pro or Premium).
 * Redirects the user to Stripe to complete payment; webhooks sync state to subscriptions table.
 *
 * Auth: Bearer token, builder role required.
 * Body: { plan: 'pro' | 'premium' }
 * Response: 200 { url: string } (redirect to Stripe)
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getBuilderPriceId, type BuilderPlanSlug } from "@/lib/stripe/config";
import { createSubscriptionCheckoutSession } from "@/lib/stripe/create-subscription-checkout-session";
import { getSiteUrl } from "@/lib/transactional-email";

const VALID_PLANS: BuilderPlanSlug[] = ["pro", "premium"];

export async function POST(req: NextRequest) {
	try {
		const { profile, admin, userId } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
			selectFields: ["stripe_customer_id", "email", "full_name"],
		});

		const body = await req.json().catch(() => ({}));
		const plan = body?.plan as string | undefined;
		if (!plan || !VALID_PLANS.includes(plan as BuilderPlanSlug)) {
			return NextResponse.json(
				{ error: "Invalid or missing plan. Use 'pro' or 'premium'." },
				{ status: 400 },
			);
		}

		const priceId = getBuilderPriceId(plan as BuilderPlanSlug);
		if (!priceId) {
			return NextResponse.json(
				{ error: "Subscription pricing not configured for this plan." },
				{ status: 503 },
			);
		}

		const baseUrl = getSiteUrl().replace(/\/$/, "");
		const session = await createSubscriptionCheckoutSession({
			admin,
			profile: {
				id: profile.id,
				stripe_customer_id: profile.stripe_customer_id,
				email: (profile as { email?: string }).email,
			},
			userId,
			priceId,
			successUrl: `${baseUrl}/builder/premium?success=true&plan=${plan}`,
			cancelUrl: `${baseUrl}/builder/subscription-checkout?canceled=true`,
			metadata: { profile_id: profile.id, user_id: userId, plan },
		});

		if (!session.url) {
			return NextResponse.json(
				{ error: "Failed to create checkout session." },
				{ status: 500 },
			);
		}

		return NextResponse.json({ url: session.url });
	} catch (err: unknown) {
		if (err instanceof NextResponse) throw err;
		console.error("[checkout-session]", err);
		return NextResponse.json(
			{ error: (err as Error)?.message ?? "Checkout session failed" },
			{ status: 500 },
		);
	}
}

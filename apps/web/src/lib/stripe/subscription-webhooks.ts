/**
 * Stripe subscription webhook handlers for builder plans.
 * Syncs customer.subscription.created/updated/deleted to subscriptions table
 * and sends in-app + email notifications.
 */

import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getBuilderPlanFromPriceId } from "@/lib/stripe/config";
import { sendTransactionalEmail } from "@/lib/transactional-email";

/** Safely convert Stripe Unix timestamp (seconds) to ISO string; fallback if missing/invalid */
function toPeriodISO(seconds: unknown): string {
	const n = typeof seconds === "number" && Number.isFinite(seconds) ? seconds : NaN;
	if (Number.isNaN(n)) return new Date().toISOString();
	const ms = n * 1000;
	const d = new Date(ms);
	if (Number.isNaN(d.getTime())) return new Date().toISOString();
	return d.toISOString();
}

/** Map Stripe subscription status to our subscriptions.status */
function mapStripeSubscriptionStatus(
	stripeStatus: string,
): "active" | "cancelled" | "expired" | "past_due" | "incomplete" {
	switch (stripeStatus) {
		case "active":
		case "trialing":
			return "active";
		case "past_due":
		case "unpaid":
			return "past_due";
		case "canceled":
		case "cancelled":
			return "cancelled";
		case "incomplete":
			return "incomplete";
		case "incomplete_expired":
		default:
			return "expired";
	}
}

/** Resolve builder profile_id from Stripe customer ID */
async function getBuilderProfileByCustomerId(
	admin: SupabaseClient,
	customerId: string,
): Promise<{ profile_id: string; user_id: string } | null> {
	const { data } = await admin
		.from("profiles")
		.select("id, user_id")
		.eq("stripe_customer_id", customerId)
		.eq("role", "builder")
		.maybeSingle();
	if (!data) return null;
	return { profile_id: data.id, user_id: data.user_id };
}

export async function handleSubscriptionUpdated(
	admin: SupabaseClient,
	event: Stripe.Event,
): Promise<void> {
	const subscription = event.data.object as Stripe.Subscription;
	const customerId =
		typeof subscription.customer === "string"
			? subscription.customer
			: subscription.customer?.id;
	if (!customerId) {
		console.warn("[subscription webhook] No customer on subscription:", subscription.id);
		return;
	}

	const profile = await getBuilderProfileByCustomerId(admin, customerId);
	if (!profile) {
		console.warn(
			"[subscription webhook] No builder profile for customer:",
			customerId,
		);
		return;
	}

	const item = subscription.items?.data?.[0];
	const priceId = item?.price?.id;
	if (!priceId) {
		console.warn("[subscription webhook] No price on subscription:", subscription.id);
		return;
	}

	const planType = getBuilderPlanFromPriceId(priceId);
	if (!planType) {
		console.warn(
			"[subscription webhook] Unknown builder price:",
			priceId,
			"subscription:",
			subscription.id,
		);
		return;
	}

	const status = mapStripeSubscriptionStatus(subscription.status);
	const periodStart = toPeriodISO(item.current_period_start);
	const periodEnd = toPeriodISO(item.current_period_end);

	// One row per builder: update by stripe_subscription_id or by profile_id + builder plan
	const { data: existingBySubId } = await admin
		.from("subscriptions")
		.select("id, stripe_subscription_id, status")
		.eq("stripe_subscription_id", subscription.id)
		.maybeSingle();

	const { data: existingByProfile } = await admin
		.from("subscriptions")
		.select("id, stripe_subscription_id, status")
		.eq("profile_id", profile.profile_id)
		.in("plan_type", ["pro", "premium"])
		.maybeSingle();

	const existing = existingBySubId ?? existingByProfile;

	if (existing) {
		await admin
			.from("subscriptions")
			.update({
				stripe_subscription_id: subscription.id,
				stripe_customer_id: customerId,
				plan_type: planType,
				status,
				current_period_start: periodStart,
				current_period_end: periodEnd,
				updated_at: new Date().toISOString(),
			})
			.eq("id", existing.id);
	} else {
		await admin.from("subscriptions").insert({
			profile_id: profile.profile_id,
			plan_type: planType,
			status,
			stripe_subscription_id: subscription.id,
			stripe_customer_id: customerId,
			current_period_start: periodStart,
			current_period_end: periodEnd,
		});
	}

	// Notify only when active
	if (status === "active") {
		const isRenewal =
			event.type === "customer.subscription.updated" &&
			existing?.stripe_subscription_id === subscription.id &&
			existing?.status === "active";
		const notifType = isRenewal ? "subscription_renewed" : "subscription_activated";
		const planLabel = planType === "pro" ? "Pro" : "Premium";
		const title = isRenewal
			? "Subscription renewed"
			: `You're on ${planLabel}`;
		const message = isRenewal
			? `Your ${planLabel} subscription has renewed. Thank you for continuing with BuildMatch.`
			: `Thank you — your ${planLabel} subscription is now active. You can post jobs and use all plan benefits.`;

		await admin.from("notifications").insert({
			user_id: profile.user_id,
			type: notifType,
			title,
			message,
			link: "/builder/premium",
			read: false,
		});

		try {
			await sendTransactionalEmail(admin, {
				recipientUserId: profile.user_id,
				type: notifType,
				title,
				message,
				link: "/builder/premium",
			});
		} catch (e) {
			console.error("[subscription webhook] Email failed:", e);
		}
	}
}

export async function handleSubscriptionDeleted(
	admin: SupabaseClient,
	event: Stripe.Event,
): Promise<void> {
	const subscription = event.data.object as Stripe.Subscription;

	const { data: row } = await admin
		.from("subscriptions")
		.select("profile_id")
		.eq("stripe_subscription_id", subscription.id)
		.maybeSingle();

	if (!row) {
		console.warn(
			"[subscription webhook] No subscription row for deleted:",
			subscription.id,
		);
		return;
	}

	await admin
		.from("subscriptions")
		.update({
			status: "cancelled",
			updated_at: new Date().toISOString(),
		})
		.eq("stripe_subscription_id", subscription.id);

	const { data: profile } = await admin
		.from("profiles")
		.select("user_id")
		.eq("id", row.profile_id)
		.maybeSingle();
	if (!profile) return;

	const title = "Subscription ended";
	const message =
		"Your builder subscription has ended. You can resubscribe anytime from the Subscription page.";

	await admin.from("notifications").insert({
		user_id: profile.user_id,
		type: "subscription_canceled",
		title,
		message,
		link: "/builder/premium",
		read: false,
	});

	try {
		await sendTransactionalEmail(admin, {
			recipientUserId: profile.user_id,
			type: "subscription_canceled",
			title,
			message,
			link: "/builder/premium",
		});
	} catch (e) {
		console.error("[subscription webhook] Email failed:", e);
	}
}

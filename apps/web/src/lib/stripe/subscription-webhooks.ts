/**
 * Stripe subscription webhook handlers for builder and subcontractor plans.
 * Syncs customer.subscription.created/updated/deleted to subscriptions table
 * and sends in-app + email notifications.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import {
	getBuilderPlanFromPriceId,
	getSubcontractorPlanFromPriceId,
} from "@/lib/stripe/config";
import { sendTransactionalEmail } from "@/lib/transactional-email";

/** Safely convert Stripe Unix timestamp (seconds) to ISO string; fallback if missing/invalid */
function toPeriodISO(seconds: unknown): string {
	const n =
		typeof seconds === "number" && Number.isFinite(seconds)
			? seconds
			: Number.NaN;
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

/** Resolve subcontractor profile_id from Stripe customer ID */
async function getSubcontractorProfileByCustomerId(
	admin: SupabaseClient,
	customerId: string,
): Promise<{ profile_id: string; user_id: string } | null> {
	const { data } = await admin
		.from("profiles")
		.select("id, user_id")
		.eq("stripe_customer_id", customerId)
		.eq("role", "subcontractor")
		.maybeSingle();
	if (!data) return null;
	return { profile_id: data.id, user_id: data.user_id };
}

type ResolvedProfile = {
	profile_id: string;
	user_id: string;
	role: "builder" | "subcontractor";
};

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
		console.warn(
			"[subscription webhook] No customer on subscription:",
			subscription.id,
		);
		return;
	}

	let resolved: ResolvedProfile | null = null;
	const builderProfile = await getBuilderProfileByCustomerId(admin, customerId);
	if (builderProfile) resolved = { ...builderProfile, role: "builder" };
	else {
		const subProfile = await getSubcontractorProfileByCustomerId(
			admin,
			customerId,
		);
		if (subProfile) resolved = { ...subProfile, role: "subcontractor" };
	}
	if (!resolved) {
		console.warn(
			"[subscription webhook] No builder or subcontractor profile for customer:",
			customerId,
		);
		return;
	}

	const item = subscription.items?.data?.[0];
	const priceId = item?.price?.id;
	if (!priceId) {
		console.warn(
			"[subscription webhook] No price on subscription:",
			subscription.id,
		);
		return;
	}

	const planType =
		resolved.role === "builder"
			? getBuilderPlanFromPriceId(priceId)
			: getSubcontractorPlanFromPriceId(priceId);
	if (!planType) {
		console.warn(
			"[subscription webhook] Unknown price for role:",
			priceId,
			resolved.role,
			"subscription:",
			subscription.id,
		);
		return;
	}

	const status = mapStripeSubscriptionStatus(subscription.status);
	const periodStart = toPeriodISO(item.current_period_start);
	const periodEnd = toPeriodISO(item.current_period_end);

	const cancelAt = subscription.cancel_at
		? new Date(subscription.cancel_at * 1000).toISOString()
		: null;

	const planTypesForProfile =
		resolved.role === "builder"
			? ["pro", "premium"]
			: ["subcontractor_premium"];

	const { data: existingBySubId } = await admin
		.from("subscriptions")
		.select("id, stripe_subscription_id, status")
		.eq("stripe_subscription_id", subscription.id)
		.maybeSingle();

	const { data: existingByProfile } = await admin
		.from("subscriptions")
		.select("id, stripe_subscription_id, status")
		.eq("profile_id", resolved.profile_id)
		.in("plan_type", planTypesForProfile)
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
				cancel_at_period_end: cancelAt,
				updated_at: new Date().toISOString(),
			})
			.eq("id", existing.id);
	} else {
		await admin.from("subscriptions").insert({
			profile_id: resolved.profile_id,
			plan_type: planType,
			status,
			stripe_subscription_id: subscription.id,
			stripe_customer_id: customerId,
			current_period_start: periodStart,
			current_period_end: periodEnd,
			cancel_at_period_end: cancelAt,
		});
	}

	if (status === "active") {
		const isRenewal =
			event.type === "customer.subscription.updated" &&
			existing?.stripe_subscription_id === subscription.id &&
			existing?.status === "active";
		const notifType = isRenewal
			? "subscription_renewed"
			: "subscription_activated";
		const link =
			resolved.role === "builder"
				? "/builder/premium"
				: "/subcontractor/premium";
		let title: string;
		let message: string;
		if (resolved.role === "builder") {
			const planLabel = planType === "pro" ? "Pro" : "Premium";
			title = isRenewal ? "Subscription renewed" : `You're on ${planLabel}`;
			message = isRenewal
				? `Your ${planLabel} subscription has renewed. Thank you for continuing with BuildMatch.`
				: `Thank you — your ${planLabel} subscription is now active. You can post jobs and use all plan benefits.`;
		} else {
			title = isRenewal ? "Subscription renewed" : "You're on Premium";
			message = isRenewal
				? "Your Premium subscription has renewed. Thank you for continuing with BuildMatch."
				: "Thank you — your Premium subscription is now active. You've got priority placement and premium tools.";
		}

		await admin.from("notifications").insert({
			user_id: resolved.user_id,
			type: notifType,
			title,
			message,
			link,
			read: false,
		});

		try {
			await sendTransactionalEmail(admin, {
				recipientUserId: resolved.user_id,
				type: notifType,
				title,
				message,
				link,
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
		.select("profile_id, plan_type")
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

	const isSubcontractor = row.plan_type === "subcontractor_premium";
	const link = isSubcontractor ? "/subcontractor/premium" : "/builder/premium";
	const title = "Subscription ended";
	const message = isSubcontractor
		? "Your Premium subscription has ended. You can resubscribe anytime from the Subscription page."
		: "Your builder subscription has ended. You can resubscribe anytime from the Subscription page.";

	await admin.from("notifications").insert({
		user_id: profile.user_id,
		type: "subscription_canceled",
		title,
		message,
		link,
		read: false,
	});

	try {
		await sendTransactionalEmail(admin, {
			recipientUserId: profile.user_id,
			type: "subscription_canceled",
			title,
			message,
			link,
		});
	} catch (e) {
		console.error("[subscription webhook] Email failed:", e);
	}
}

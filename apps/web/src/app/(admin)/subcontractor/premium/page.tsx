'use client';
import {
	ArrowRight,
	BadgeCheck,
	BarChart3,
	Bell,
	Check,
	Crown,
	Headphones,
	Loader2,
	TrendingUp,
	X,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useSubcontractorSubscription } from "@/hooks/useSubcontractorSubscription";

const features = [
	{
		icon: BadgeCheck,
		title: "Featured Profile Badge",
		description:
			"Stand out in search results with a premium badge that shows builders you're serious.",
	},
	{
		icon: TrendingUp,
		title: "Priority Placement",
		description:
			"Get featured higher to the right builders when jobs go live — more views, more invites.",
	},
	{
		icon: Bell,
		title: "Priority Job Alerts",
		description:
			"Get notified first when new jobs matching your trade and area are posted.",
	},
	{
		icon: BarChart3,
		title: "Bid Analytics",
		description:
			"Track your bid success rate, average win rates, and improve your quoting strategy.",
	},
	{
		icon: Headphones,
		title: "Priority Support",
		description:
			"Get help when you need it with priority response from our support team.",
	},
];

const standardFeatures = [
	"Create verified profile",
	"Browse all available jobs",
	"Submit unlimited bids",
	"Build your reputation with reviews",
	"Get notified about relevant jobs",
	"In-app messaging",
	"Clear payment terms",
];

export default function SubcontractorPremium() {
	const searchParams = useSearchParams();
	const { hasPremium, loading: subscriptionLoading, refresh, refetch } =
		useSubcontractorSubscription();
	const [showSuccessBanner, setShowSuccessBanner] = useState(false);
	const success = searchParams.get("success") === "true";
	const planFromUrl = searchParams.get("plan");
	const hasShown = useRef(false);

	// After checkout redirect, show premium state immediately (webhook may be delayed)
	const showAsPremium = hasPremium || (success && planFromUrl === "premium");

	useEffect(() => {
		if (!success || hasShown.current) return;
		hasShown.current = true;
		setShowSuccessBanner(true);
		refresh();
		const t = setTimeout(() => refetch(), 1500);
		return () => clearTimeout(t);
	}, [success, refresh, refetch]);

	return (
		<div className="space-y-6">
				<PageHeader
					title="Premium Subscription"
					description="Priority placement, faster alerts, and powerful analytics"
				/>

				{showSuccessBanner && (
					<Card className="border-emerald-500/50 bg-emerald-500/10">
						<CardContent className="flex items-center justify-between py-4">
							<p className="font-medium text-foreground">
								Your Premium subscription is now active. You’ve got priority
								placement, premium tools, and priority support.
							</p>
							<Button
								variant="ghost"
								size="icon"
								aria-label="Dismiss"
								onClick={() => setShowSuccessBanner(false)}
							>
								<X className="h-4 w-4" />
							</Button>
						</CardContent>
					</Card>
				)}

				{/* Compare Plans */}
				{subscriptionLoading ? (
					<Card>
						<CardContent className="flex items-center justify-center py-12">
							<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
						</CardContent>
					</Card>
				) : (
				<div className="grid gap-6 md:grid-cols-2">
					{/* Standard Plan */}
					<Card className="border-border">
						<CardHeader>
							<CardTitle>Standard</CardTitle>
							<CardDescription>Pay as you work</CardDescription>
						</CardHeader>
						<CardContent className="space-y-6">
							<div>
								<span className="font-extrabold text-3xl text-foreground">
									Commission-based
								</span>
								<p className="mt-1 font-medium text-accent text-sm">
									10% base · 7.5% repeat / $75k-$150k · 5% $150k+
								</p>
							</div>
							<ul className="space-y-3">
								{standardFeatures.map((item) => (
									<li key={item} className="flex items-start gap-3">
										<Check className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
										<span className="text-muted-foreground text-sm">
											{item}
										</span>
									</li>
								))}
							</ul>
							<p className="border-border border-t pt-4 text-muted-foreground text-sm">
								{!showAsPremium && "Your current plan"}
							</p>
						</CardContent>
					</Card>

					{/* Premium Plan */}
					<Card className="relative border-accent/50 bg-gradient-to-br from-accent/5 to-primary/5">
						<div className="absolute -top-3 left-1/2 -translate-x-1/2">
							<span className="rounded-full bg-gradient-accent px-4 py-1 font-semibold text-accent-foreground text-sm">
								{showAsPremium ? "Current plan" : "Recommended"}
							</span>
						</div>
						<CardHeader>
							<div className="flex items-center gap-3">
								<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-accent">
									<Crown className="h-5 w-5 text-accent-foreground" />
								</div>
								<div>
									<CardTitle>Premium</CardTitle>
									<CardDescription>Stand out from the crowd</CardDescription>
								</div>
							</div>
						</CardHeader>
						<CardContent className="space-y-6">
							<div>
								<span className="font-extrabold text-4xl text-foreground">
									$75
								</span>
								<span className="text-muted-foreground">/month</span>
								<p className="mt-1 font-medium text-accent text-sm">
									Premium tools + priority placement
								</p>
							</div>
							<ul className="space-y-3">
								{features.map((feature) => (
									<li key={feature.title} className="flex items-start gap-3">
										<feature.icon className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
										<div>
											<span className="font-medium text-foreground text-sm">
												{feature.title}
											</span>
										</div>
									</li>
								))}
							</ul>
							{showAsPremium ? (
								<div className="rounded-lg border border-accent/30 bg-accent/5 px-4 py-3 text-center">
									<p className="font-medium text-foreground text-sm">
										You’re on Premium
									</p>
									<p className="text-muted-foreground text-xs">
										Manage your subscription via your account email from Stripe.
									</p>
								</div>
							) : (
								<Button variant="hero" size="lg" className="w-full" asChild>
									<Link href="/subcontractor/subscription-checkout?plan=premium">
										Upgrade to Premium
										<ArrowRight className="h-5 w-5" />
									</Link>
								</Button>
							)}
						</CardContent>
					</Card>
				</div>
				)}

				{/* Feature Details */}
				<div>
					<h2 className="mb-6 font-bold text-foreground text-xl">
						Premium Benefits Explained
					</h2>
					<div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
						{features.map((feature) => (
							<Card key={feature.title}>
								<CardContent className="pt-6">
									<div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10">
										<feature.icon className="h-6 w-6 text-accent" />
									</div>
									<h3 className="mb-2 font-bold text-foreground">
										{feature.title}
									</h3>
									<p className="text-muted-foreground text-sm">
										{feature.description}
									</p>
								</CardContent>
							</Card>
						))}
					</div>
				</div>

				{/* Commission Comparison */}
				<Card>
					<CardHeader>
						<CardTitle>Commission Comparison</CardTitle>
						<CardDescription>
							Commission is tiered and applies to everyone
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="border-border border-b">
										<th className="py-3 text-left font-semibold text-foreground">
											Scenario
										</th>
										<th className="py-3 text-right font-semibold text-foreground">
											Standard
										</th>
										<th className="py-3 text-right font-semibold text-accent">
											Premium
										</th>
										<th className="py-3 text-right font-semibold text-accent">
											You Save
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									<tr>
										<td className="py-3 text-muted-foreground">
											Typical job ($5,000)
										</td>
										<td className="py-3 text-right text-foreground">
											$500 (10%)
										</td>
										<td className="py-3 text-right text-accent">$500 (10%)</td>
										<td className="py-3 text-right text-muted-foreground">
											$0
										</td>
									</tr>
									<tr>
										<td className="py-3 text-muted-foreground">
											Repeat builder (3+ completed jobs, $5,000)
										</td>
										<td className="py-3 text-right text-foreground">
											$375 (7.5%)
										</td>
										<td className="py-3 text-right text-accent">$375 (7.5%)</td>
										<td className="py-3 text-right text-muted-foreground">
											$0
										</td>
									</tr>
									<tr>
										<td className="py-3 text-muted-foreground">
											Job from $75k-$150k ($100,000 ex GST)
										</td>
										<td className="py-3 text-right text-foreground">
											$7,500 (7.5%)
										</td>
										<td className="py-3 text-right text-accent">$7,500 (7.5%)</td>
										<td className="py-3 text-right text-muted-foreground">
											$0
										</td>
									</tr>
								</tbody>
							</table>
						</div>
						<p className="mt-4 text-muted-foreground text-sm">
							Premium is about getting seen first, getting notified faster, and
							having better tools — your commission is still based on the
							standard tiers.
						</p>
					</CardContent>
				</Card>

				{/* FAQ */}
				<Card>
					<CardHeader>
						<CardTitle>Frequently Asked Questions</CardTitle>
					</CardHeader>
					<CardContent className="space-y-6">
						<div>
							<h4 className="mb-2 font-semibold text-foreground">
								How does commission work?
							</h4>
							<p className="text-muted-foreground text-sm">
								Commission is tiered: 10% base, 7.5% after 3+ completed jobs
								with the same builder, and 7.5% on jobs from $75k-$150k
								(ex GST). Jobs above $150k (ex GST) are 5%.
							</p>
						</div>
						<div>
							<h4 className="mb-2 font-semibold text-foreground">
								Can I cancel anytime?
							</h4>
							<p className="text-muted-foreground text-sm">
								Yes, you can cancel your subscription at any time. Your premium
								benefits will remain active until the end of your current
								billing period, then you'll return to the standard commission
								structure.
							</p>
						</div>
						<div>
							<h4 className="mb-2 font-semibold text-foreground">
								What is the featured profile badge?
							</h4>
							<p className="text-muted-foreground text-sm">
								Premium members get a special badge on their profile that shows
								builders you're a committed professional. This badge appears in
								search results and on your bid submissions.
							</p>
						</div>
					</CardContent>
				</Card>
			</div>
	);
}

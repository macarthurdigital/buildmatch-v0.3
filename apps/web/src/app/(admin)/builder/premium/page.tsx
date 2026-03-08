"use client";

import {
	AlertTriangle,
	ArrowRight,
	BadgeCheck,
	Check,
	Clock,
	Crown,
	Gift,
	Loader2,
	Shield,
	Star,
	Zap,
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
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Progress } from "@/components/ui/progress";
import { useBuilderSubscription } from "@/hooks/useBuilderSubscription";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const planDetails = {
	starter: {
		name: "Starter",
		description: "Try risk-free, no commitment",
		price: "FREE",
		period: "",
		highlight: "First 3 jobs or 90 days",
		icon: Gift,
		features: [
			"Post up to 3 jobs",
			"Smart matching to vetted subcontractors",
			"Review bids and choose the best fit",
			"Rate and review subcontractors",
			"Build your preferred contacts list",
			"In-app messaging",
		],
	},
	pro: {
		name: "Pro",
		description: "For growing builders",
		price: "$150",
		period: "/month",
		highlight: "4-10 jobs or $50k-$150k volume",
		icon: Zap,
		features: [
			"Post up to 10 jobs per month",
			"Everything in Starter",
			"Time tracking for hourly jobs",
			"Priority support response",
			"Verified builder badge",
		],
	},
	premium: {
		name: "Premium",
		description: "For high-volume builders",
		price: "$250",
		period: "/month",
		highlight: "11+ jobs or $150k+ volume",
		icon: Crown,
		features: [
			"Unlimited job postings",
			"Everything in Pro",
			"Dedicated account support",
			"Early access to new features",
		],
	},
};

const premiumBenefits = [
	{
		icon: Shield,
		title: "Clear Payment Terms",
		description:
			"We secure the funds when quotes are accepted, protecting both you and the subbie.",
	},
	{
		icon: BadgeCheck,
		title: "Verified Builder Badge",
		description:
			"Stand out with a verified badge that builds trust and attracts top-tier subcontractors.",
	},
	{
		icon: Clock,
		title: "Priority Support",
		description:
			"Get help when you need it with priority response from our support team.",
	},
	{
		icon: Star,
		title: "Time Tracking",
		description:
			"Track hours for hourly jobs with built-in time logging and approval workflows.",
	},
];

export default function BuilderPremium() {
	const searchParams = useSearchParams();
	const { status, loading, refresh } = useBuilderSubscription();
	const [showSuccessBanner, setShowSuccessBanner] = useState(false);
	const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
	const [cancelLoading, setCancelLoading] = useState(false);

	const success = searchParams.get("success") === "true";
	const planFromUrl = searchParams.get("plan");
	const hasRefreshed = useRef(false);

	useEffect(() => {
		if (!success) return;
		setShowSuccessBanner(true);
		if (!hasRefreshed.current) {
			hasRefreshed.current = true;
			refresh();
		}
	}, [success, refresh]);

	const formatCurrency = (amount: number) => {
		return new Intl.NumberFormat("en-AU", {
			style: "currency",
			currency: "AUD",
			maximumFractionDigits: 0,
		}).format(amount);
	};

	const getCurrentPlanInfo = () => {
		if (!status) return planDetails.starter;
		return planDetails[status.current_tier] || planDetails.starter;
	};

	const currentPlan = getCurrentPlanInfo();

	return (
		<div className="space-y-6">
				<PageHeader
					title="Builder Plans"
					description="Start free, pay only when you are ready to scale"
				/>

				{showSuccessBanner && (
					<Card className="border-emerald-500/50 bg-emerald-500/10">
						<CardContent className="py-4">
							<p className="font-medium text-foreground">
								Thank you — you’re on{" "}
								{planFromUrl === "premium"
									? "Premium"
									: planFromUrl === "pro"
										? "Pro"
										: "your new plan"}
								.
							</p>
							<p className="text-muted-foreground text-sm">
								Your subscription is active. You can post jobs and use all plan
								benefits.
							</p>
							<Button
								variant="ghost"
								size="sm"
								className="mt-2"
								onClick={() => setShowSuccessBanner(false)}
							>
								Dismiss
							</Button>
						</CardContent>
					</Card>
				)}

				{loading ? (
					<Card>
						<CardContent className="flex items-center justify-center py-12">
							<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
						</CardContent>
					</Card>
				) : (
					<>
						{/* Current Status Banner */}
						{status && (
							<Card
								className={cn(
									"border-2",
									!status.can_post_jobs
										? "border-destructive bg-destructive/5"
										: "border-accent/50 bg-gradient-to-r from-accent/10 to-primary/10",
								)}
							>
								<CardContent className="py-4">
									<div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
										<div className="flex items-center gap-3">
											{!status.can_post_jobs ? (
												<AlertTriangle className="h-6 w-6 text-destructive" />
											) : (
												<currentPlan.icon className="h-6 w-6 text-accent" />
											)}
											<div>
												<p className="font-semibold text-foreground">
													{status.can_post_jobs
														? `You're on ${currentPlan.name}`
														: "Upgrade Required"}
												</p>
												<p className="text-muted-foreground text-sm">
													{status.upgrade_reason ||
														(status.current_tier === "starter"
															? `${3 - status.job_count} jobs remaining • ${status.trial_days_remaining} days left in trial`
															: status.cancel_at_period_end
																? `Ends ${new Date(status.cancel_at_period_end).toLocaleDateString()}`
																: status.subscription_ends
																	? `Renews ${new Date(status.subscription_ends).toLocaleDateString()}`
																	: "")}
												</p>
											</div>
										</div>
										{!status.can_post_jobs && (
											<Button asChild>
												<Link href="/builder/subscription-checkout">
													Upgrade Now <ArrowRight className="ml-1 h-4 w-4" />
												</Link>
											</Button>
										)}
									</div>
								</CardContent>
							</Card>
						)}

						{/* Usage Stats */}
						{status && (
							<div className="grid gap-4 md:grid-cols-3">
								<Card>
									<CardContent className="pt-6">
										<div className="space-y-2">
											<div className="flex justify-between text-sm">
												<span className="text-muted-foreground">
													Jobs Posted
												</span>
												<span className="font-semibold text-foreground">
													{status.job_count}{" "}
													{status.current_tier === "starter"
														? "/ 3"
														: status.current_tier === "pro"
															? "/ 10"
															: ""}
												</span>
											</div>
											{status.current_tier !== "premium" && (
												<Progress
													value={
														status.current_tier === "starter"
															? (status.job_count / 3) * 100
															: (status.job_count / 10) * 100
													}
													className="h-2"
												/>
											)}
										</div>
									</CardContent>
								</Card>

								<Card>
									<CardContent className="pt-6">
										<div className="space-y-2">
											<div className="flex justify-between text-sm">
												<span className="text-muted-foreground">
													Monthly Volume
												</span>
												<span className="font-semibold text-foreground">
													{formatCurrency(status.monthly_volume)}
													{status.current_tier === "pro" ? " / $150k" : ""}
												</span>
											</div>
											{status.current_tier === "pro" && (
												<Progress
													value={Math.min(
														(status.monthly_volume / 150000) * 100,
														100,
													)}
													className="h-2"
												/>
											)}
										</div>
									</CardContent>
								</Card>

								<Card>
									<CardContent className="pt-6">
										<div className="space-y-2">
											<div className="flex justify-between text-sm">
												<span className="text-muted-foreground">
													{status.current_tier === "starter"
														? "Trial Days Left"
														: "Current Plan"}
												</span>
												<span className="font-semibold text-foreground">
													{status.current_tier === "starter"
														? `${status.trial_days_remaining} days`
														: currentPlan.name}
												</span>
											</div>
											{status.current_tier === "starter" && (
												<Progress
													value={(status.trial_days_remaining / 90) * 100}
													className="h-2"
												/>
											)}
										</div>
									</CardContent>
								</Card>
							</div>
						)}

						{/* Pricing Cards */}
						<div className="grid gap-6 md:grid-cols-3">
							{(["starter", "pro", "premium"] as const).map((tier) => {
								const plan = planDetails[tier];
								const isCurrent = status?.current_tier === tier;
								const isPopular =
									tier === "starter" && status?.current_tier === "starter";

								return (
									<Card
										key={tier}
										className={cn(
											"relative transition-all",
											isCurrent
												? "border-accent/50 shadow-accent"
												: "border-border",
										)}
									>
										{isCurrent && (
											<span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-accent px-3 py-1 font-semibold text-accent-foreground text-xs">
												Current Plan
											</span>
										)}
										<CardHeader>
											<div className="mb-2 flex items-center gap-3">
												<div
													className={cn(
														"flex h-10 w-10 items-center justify-center rounded-xl",
														isCurrent ? "bg-gradient-accent" : "bg-accent/10",
													)}
												>
													<plan.icon
														className={cn(
															"h-5 w-5",
															isCurrent
																? "text-accent-foreground"
																: "text-accent",
														)}
													/>
												</div>
												<div>
													<CardTitle className="text-lg">{plan.name}</CardTitle>
													<CardDescription className="text-xs">
														{plan.description}
													</CardDescription>
												</div>
											</div>
										</CardHeader>
										<CardContent className="flex flex-col space-y-4">
											<div>
												<div className="flex items-baseline gap-1">
													<span className="font-extrabold text-3xl text-foreground">
														{plan.price}
													</span>
													{plan.period && (
														<span className="text-muted-foreground text-sm">
															{plan.period}
														</span>
													)}
												</div>
												{plan.highlight && (
													<p className="mt-1 font-medium text-accent text-xs">
														{plan.highlight}
													</p>
												)}
											</div>

											<ul className="min-h-[180px] space-y-2">
												{plan.features.map((feature) => (
													<li key={feature} className="flex items-start gap-2">
														<Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
														<span className="text-muted-foreground text-sm">
															{feature}
														</span>
													</li>
												))}
											</ul>

											{isCurrent ? (
												<div className="space-y-2">
													{tier === "starter" ? (
														<Button
															variant="outline"
															className="w-full"
															size="sm"
															disabled
														>
															Current Plan
														</Button>
													) : status?.subscription_active ? (
														status.cancel_at_period_end ? (
															<Button
																variant="outline"
																className="w-full"
																size="sm"
																disabled
															>
																Cancellation Scheduled
															</Button>
														) : (
															<AlertDialog
																open={cancelDialogOpen}
																onOpenChange={setCancelDialogOpen}
															>
																<AlertDialogTrigger asChild>
																	<Button
																		variant="outline"
																		className="w-full"
																		size="sm"
																	>
																		Cancel Subscription
																	</Button>
																</AlertDialogTrigger>
																<AlertDialogContent>
																	<AlertDialogHeader>
																		<AlertDialogTitle>
																			Cancel subscription?
																		</AlertDialogTitle>
																		<AlertDialogDescription>
																			Your access continues until{" "}
																			{status.subscription_ends
																				? new Date(
																						status.subscription_ends,
																					).toLocaleDateString()
																				: "the end of your billing period"}
																			. You can resubscribe at any time.
																		</AlertDialogDescription>
																	</AlertDialogHeader>
																	<AlertDialogFooter>
																		<AlertDialogCancel>
																			Keep subscription
																		</AlertDialogCancel>
																		<AlertDialogAction
																			onClick={async () => {
																				const {
																					data: { session },
																				} = await supabase.auth.getSession();
																				if (!session?.access_token) return;
																				setCancelLoading(true);
																				try {
																					const res = await fetch(
																						"/api/stripe/subscriptions/cancel",
																						{
																							method: "POST",
																							headers: {
																								Authorization: `Bearer ${session.access_token}`,
																							},
																						},
																					);
																					if (res.ok) {
																						setCancelDialogOpen(false);
																						await refresh();
																					}
																				} finally {
																					setCancelLoading(false);
																				}
																			}}
																			disabled={cancelLoading}
																		>
																			{cancelLoading ? (
																				<Loader2 className="h-4 w-4 animate-spin" />
																			) : (
																				"Cancel at period end"
																			)}
																		</AlertDialogAction>
																	</AlertDialogFooter>
																</AlertDialogContent>
															</AlertDialog>
														)
													) : (
														<Button
															variant="outline"
															className="w-full"
															size="sm"
															disabled
														>
															Current Plan
														</Button>
													)}
												</div>
											) : (
												<Button
													variant={tier === "starter" ? "outline" : "default"}
													className={cn(
														"w-full",
														tier === "starter"
															? "border-amber-500 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950"
															: "bg-emerald-600 text-white hover:bg-emerald-700",
													)}
													size="sm"
													asChild
												>
													<Link
														href={`/builder/subscription-checkout?plan=${tier}`}
													>
														{tier === "starter"
															? "Downgrade to Starter"
															: `Upgrade to ${plan.name}`}
														<ArrowRight className="ml-1 h-4 w-4" />
													</Link>
												</Button>
											)}
										</CardContent>
									</Card>
								);
							})}
						</div>
					</>
				)}

				{/* Premium Benefits */}
				<div>
					<h2 className="mb-4 font-bold text-foreground text-xl">
						Pro & Premium Benefits
					</h2>
					<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
						{premiumBenefits.map((benefit) => (
							<Card key={benefit.title}>
								<CardContent className="pt-4 pb-4">
									<div className="flex items-start gap-3">
										<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10">
											<benefit.icon className="h-5 w-5 text-accent" />
										</div>
										<div>
											<h3 className="mb-1 font-semibold text-foreground text-sm">
												{benefit.title}
											</h3>
											<p className="text-muted-foreground text-xs">
												{benefit.description}
											</p>
										</div>
									</div>
								</CardContent>
							</Card>
						))}
					</div>
				</div>

				{/* FAQ */}
				<Card>
					<CardHeader>
						<CardTitle>Frequently Asked Questions</CardTitle>
					</CardHeader>
					<CardContent className="space-y-6">
						<div>
							<h4 className="mb-2 font-semibold text-foreground">
								What happens after my 3 free jobs?
							</h4>
							<p className="text-muted-foreground text-sm">
								After completing 3 jobs, you will need to upgrade to Pro
								($150/month) or Premium ($250/month) to continue posting. There
								is also a 90-day cap — if you have not used all 3 jobs within 90
								days, you will need to upgrade.
							</p>
						</div>
						<div>
							<h4 className="mb-2 font-semibold text-foreground">
								What triggers an automatic upgrade?
							</h4>
							<p className="text-muted-foreground text-sm">
								If your monthly job volume exceeds $150,000, you will be
								prompted to upgrade to Premium. Pro plan supports up to $150k in
								monthly volume.
							</p>
						</div>
						<div>
							<h4 className="mb-2 font-semibold text-foreground">
								Can I cancel anytime?
							</h4>
							<p className="text-muted-foreground text-sm">
								Yes, you can cancel your subscription at any time. Your premium
								benefits will remain active until the end of your current
								billing period.
							</p>
						</div>
						<div>
							<h4 className="mb-2 font-semibold text-foreground">
								How do I know which plan is right for me?
							</h4>
							<p className="text-muted-foreground text-sm">
								Start free and see how the platform works. If you are posting
								4-10 jobs monthly or running $50k-$150k through the platform,
								Pro is perfect. For 11+ jobs or $150k+ volume, Premium gives you
								unlimited posting and dedicated support.
							</p>
						</div>
					</CardContent>
				</Card>
			</div>
	);
}

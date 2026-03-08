import {
	ArrowRight,
	BadgeCheck,
	Check,
	Clock,
	Shield,
	Star,
	Users,
	Zap,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const subcontractorPlans = [
	{
	  name: "Standard",
	  description: "Pay as you work",
	  price: "Commission-based",
	  period: "",
	  highlight: "No upfront fees",
	  features: [
		"Tiered commission based on job size",
		"Discounted rates for repeat work with the same builder",
		"Create verified profile",
		"Browse all available jobs",
		"Submit unlimited bids",
		"Build your reputation with reviews",
		"Get notified about relevant jobs",
	  ],
	  cta: "Get Started",
	  popular: true,
	},
	{
	  name: "Premium",
	  description: "Stand out from the crowd",
	  price: "$75",
	  period: "/month",
	  highlight: "Priority placement + analytics",
	  features: [
		"Priority placement in search results",
		"Featured profile badge",
		"Advanced job alerts",
		"Analytics on your bids",
		"Priority support",
	  ],
	  cta: "Upgrade",
	  popular: false,
	},
  ];
  
  const builderPlans = [
	{
	  name: "Starter",
	  description: "Try risk-free, no commitment",
	  price: "FREE",
	  period: "",
	  highlight: "First 3 jobs or 90 days",
	  tier: "starter",
	  features: [
		"Post up to 3 jobs",
		"Smart matching to vetted subcontractors",
		"Review bids and choose the best fit",
		"Rate and review subcontractors",
		"Build your preferred contacts list",
		"In-app messaging",
		"90-day trial period",
	  ],
	  cta: "Start Free",
	  popular: true,
	},
	{
	  name: "Pro",
	  description: "For growing builders",
	  price: "$150",
	  period: "/month",
	  highlight: "4-10 jobs or $50k-$150k volume",
	  tier: "pro",
	  features: [
		"Post up to 10 jobs per month",
		"Everything in Starter",
		"Calendar access & scheduling",
		"Site diary with photo uploads",
		"Time tracking for hourly jobs",
		"Priority support response",
		"Verified builder badge",
	  ],
	  cta: "Upgrade to Pro",
	  popular: false,
	},
	{
	  name: "Premium",
	  description: "For high-volume builders",
	  price: "$250",
	  period: "/month",
	  highlight: "11+ jobs or $150k+ volume",
	  tier: "premium",
	  features: [
		"Unlimited job postings",
		"Everything in Pro",
		"Consolidated client invoicing",
		"Project reporting & analytics",
		"Dedicated account support",
		"Early access to new features",
	  ],
	  cta: "Go Premium",
	  popular: false,
	},
  ];
  
  const faqs = [
	{
	  q: "How does the subcontractor commission work?",
	  a: "Subcontractors pay a tiered commission that's based on job size — the bigger the job, the lower the rate. You also get discounted rates when you complete repeat work with the same builder.",
	},
	{
	  q: "What do builders pay?",
	  a: "Builders start completely free — post your first 3 jobs with no cost and no commitment. After that, choose Pro ($150/month) for up to 10 jobs, or Premium ($250/month) for unlimited jobs. There's also a 90-day cap on the free trial.",
	},
	{
	  q: "What happens after 90 days on the free plan?",
	  a: "After 90 days, you'll need to upgrade to Pro ($150/month) to continue posting jobs, even if you haven't used all 3 free jobs. This ensures you experience the full platform before committing.",
	},
	{
	  q: "How does the review system work?",
	  a: "After each completed job, both parties can rate and review each other. These reviews build your reputation and help you get matched to better opportunities.",
	},
  ];

export default function Pricing() {
	return (
		<main className="min-h-screen bg-background">
			{/* Hero */}
			<section className="relative bg-gradient-hero pt-32 pb-20">
				<div className="container relative z-10 mx-auto px-4">
					<div className="mx-auto max-w-3xl text-center">
						<span className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-4 py-2 font-medium text-primary-foreground dark:text-primary text-sm">
							Simple, Transparent Pricing
						</span>
						<h1 className="mb-6 font-extrabold text-4xl text-primary-foreground dark:text-primary md:text-5xl lg:text-6xl">
							Get Paid On Time.{" "}
							<span className="text-gradient">Every Time.</span>
						</h1>
						<p className="mx-auto max-w-2xl text-lg text-primary-foreground/80 dark:text-primary/80">
							Work to agreed milestones. When the builder approves each one, they pay and you get paid — no chasing invoices.
						</p>
					</div>
				</div>
			</section>

			{/* Subcontractor Pricing */}
			<section className="-mt-10 py-24">
				<div className="container mx-auto px-4">
					<div className="mb-12 text-center">
						<h2 className="mb-2 font-bold text-3xl text-foreground">
							For Subcontractors
						</h2>
						<p className="text-muted-foreground">
							Lower rates the more you work with each builder
						</p>
					</div>
					<div className="mx-auto grid max-w-3xl gap-8 md:grid-cols-2 ">
						{subcontractorPlans.map((plan) => (
							<div
								key={plan.name}
								className={cn(
									"relative rounded-2xl border p-8 transition-all flex flex-col justify-between",
									plan.popular
										? "border-accent bg-card shadow-accent"
										: "border-border bg-card shadow-soft",
								)}
							>
								{plan.popular && (
									<span className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-gradient-accent px-4 py-1 font-semibold text-accent-foreground text-sm">
										Most Popular
									</span>
								)}

								<div>
									<h3 className="mb-2 font-bold text-foreground text-xl">
										{plan.name}
									</h3>
									<p className="mb-4 text-muted-foreground text-sm">
										{plan.description}
									</p>
									<div className="mb-2">
										<span className="font-extrabold text-3xl text-foreground">
											{plan.price}
										</span>
										{plan.period && (
											<span className="text-muted-foreground">
												{" "}
												{plan.period}
											</span>
										)}
									</div>
									{plan.highlight && (
										<p className="mb-6 font-medium text-accent text-sm">
											{plan.highlight}
										</p>
									)}
								</div>

								<ul className="mb-8 space-y-3 flex-1">
									{plan.features.map((feature) => (
										<li key={feature} className="flex items-start gap-3">
											<Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
											<span className="text-foreground text-sm">{feature}</span>
										</li>
									))}
								</ul>

								<Button
									asChild
									variant={plan.popular ? "hero" : "outline"}
									className="w-full"
									size="lg"
								>
									<Link href="/get-started">
										{plan.cta}
										<ArrowRight className="h-4 w-4" />
									</Link>
								</Button>
							</div>
						))}
					</div>

					{/* Commission explanation */}
					<div className="mx-auto mt-12 max-w-2xl rounded-xl border border-accent/20 bg-accent/10 p-6 text-center">
						<div className="mb-3 flex items-center justify-center gap-2">
							<Zap className="h-5 w-5 text-accent" />
							<span className="font-semibold text-foreground">
								Loyalty Pays Off
							</span>
						</div>
						<p className="text-muted-foreground text-sm">
						Commission is tiered based on job size - bigger jobs mean lower rates. Plus, you earn
						discounted rates for repeat work with the same builder. The more you use BuildMatch, the less
						you pay.
						</p>
					</div>
				</div>
			</section>

			{/* Builder Pricing */}
			<section className="bg-muted/50 py-24">
				<div className="container mx-auto px-4">
					<div className="mb-12 text-center">
						<h2 className="mb-2 font-bold text-3xl text-foreground">
							For Builders
						</h2>
						<p className="text-muted-foreground">
							Start free, pay only when you're ready to scale
						</p>
					</div>
					<div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
						{builderPlans.map((plan) => (
							<div
								key={plan.name}
								className={cn(
									"relative rounded-2xl border p-8 transition-all flex flex-col justify-between",
									plan.popular
										? "border-accent bg-card shadow-accent"
										: "border-border bg-card shadow-soft",
								)}
							>
								{plan.popular && (
									<span className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-gradient-accent px-4 py-1 font-semibold text-accent-foreground text-sm">
										Start Here
									</span>
								)}

								<div>
									<h3 className="mb-2 font-bold text-foreground text-xl">
										{plan.name}
									</h3>
									<p className="mb-4 text-muted-foreground text-sm">
										{plan.description}
									</p>
									<div className="mb-2">
										<span className="font-extrabold text-4xl text-foreground">
											{plan.price}
										</span>
										{plan.period && (
											<span className="text-muted-foreground">
												{" "}
												{plan.period}
											</span>
										)}
									</div>
									{plan.highlight && (
										<p className="mb-6 font-medium text-accent text-sm">
											{plan.highlight}
										</p>
									)}
								</div>

								<ul className="mb-8 space-y-3 flex-1">
									{plan.features.map((feature) => (
										<li key={feature} className="flex items-start gap-3">
											<Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
											<span className="text-foreground text-sm">{feature}</span>
										</li>
									))}
								</ul>

								<Button
									asChild
									variant={plan.popular ? "hero" : "outline"}
									className="w-full"
									size="lg"
								>
									<Link href="/get-started">
										{plan.cta}
										<ArrowRight className="h-4 w-4" />
									</Link>
								</Button>
							</div>
						))}
					</div>

					{/* Premium benefits highlight */}
					<div className="mx-auto mt-16 grid max-w-4xl gap-6 md:grid-cols-2">
						<div className="rounded-xl border border-border bg-card p-6 text-center">
							<div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
								<BadgeCheck className="h-6 w-6 text-accent" />
							</div>
							<h4 className="mb-2 font-bold text-foreground">Verified Badge</h4>
							<p className="text-muted-foreground text-sm">
								Stand out with a verified builder badge that builds trust with
								subbies.
							</p>
						</div>
						<div className="rounded-xl border border-border bg-card p-6 text-center">
							<div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
								<Shield className="h-6 w-6 text-accent" />
							</div>
							<h4 className="mb-2 font-bold text-foreground">
								Clear Payment Terms
							</h4>
							<p className="text-muted-foreground text-sm">
								Builders pay when they approve each milestone. You get paid as soon as they approve. The platform tracks everything.
							</p>
						</div>
					</div>
				</div>
			</section>

			{/* Reputation System Highlight */}
			<section className="bg-background py-24">
				<div className="container mx-auto px-4">
					<div className="mx-auto max-w-4xl text-center">
						<div className="mb-6 inline-flex items-center gap-2 rounded-full bg-accent/10 px-4 py-2 font-medium text-accent text-sm">
							<Star className="h-4 w-4" />
							Reputation Matters
						</div>
						<h2 className="mb-6 font-bold text-3xl text-foreground md:text-4xl">
							Your Work Speaks for Itself
						</h2>
						<p className="mx-auto mb-12 max-w-2xl text-lg text-muted-foreground">
							Every completed job builds your reputation. High-rated
							subcontractors get recommended first for new jobs, and top
							builders attract the best trades.
						</p>

						<div className="grid gap-8 md:grid-cols-3">
							<div className="rounded-xl border border-border bg-card p-6">
								<div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
									<Star className="h-6 w-6 text-accent" />
								</div>
								<h3 className="mb-2 font-bold text-foreground">
									Build Your Track Record
								</h3>
								<p className="text-muted-foreground text-sm">
									Complete jobs, get reviewed, and build a verified history that
									follows you.
								</p>
							</div>
							<div className="rounded-xl border border-border bg-card p-6">
								<div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
									<Users className="h-6 w-6 text-accent" />
								</div>
								<h3 className="mb-2 font-bold text-foreground">
									Get Recommended First
								</h3>
								<p className="text-muted-foreground text-sm">
									High ratings mean you're shown first when builders post new
									jobs in your area.
								</p>
							</div>
							<div className="rounded-xl border border-border bg-card p-6">
								<div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
									<Shield className="h-6 w-6 text-accent" />
								</div>
								<h3 className="mb-2 font-bold text-foreground">
									Trust Works Both Ways
								</h3>
								<p className="text-muted-foreground text-sm">
									Subcontractors rate builders too — everyone is accountable.
								</p>
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* FAQ */}
			<section className="bg-muted/50 py-24">
				<div className="container mx-auto px-4">
					<div className="mb-16 text-center">
						<h2 className="mb-4 font-bold text-3xl text-foreground md:text-4xl">
							Frequently Asked Questions
						</h2>
					</div>
					<div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-2">
						{faqs.map((faq) => (
							<div
								key={faq.q}
								className="rounded-xl border border-border bg-card p-6"
							>
								<h4 className="mb-2 font-bold text-foreground">{faq.q}</h4>
								<p className="text-muted-foreground text-sm">{faq.a}</p>
							</div>
						))}
					</div>
				</div>
			</section>
		</main>
	);
}

import {
	ArrowRight,
	Bell,
	CheckCircle,
	FileText,
	Handshake,
	HardHat,
	MapPin,
	Shield,
	Star,
	Users,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const steps = [
	{
		number: "1",
		icon: FileText,
		title: "Post Your Project",
		description:
			"Builders create a detailed project brief including scope, timeline, and location. Select your trade type and we'll handle the rest.",
	},
	{
		number: "2",
		icon: Bell,
		title: "Right Trades Get Notified",
		description:
			"Sparkies see electrical jobs. Plumbers see plumbing. We notify only the relevant trades in your area — no spam, no time wasters.",
	},
	{
		number: "3",
		icon: MapPin,
		title: "Site Visit Before Bidding",
		description:
			"Subbies can request to visit the job site before submitting a quote. Better estimates mean fewer surprises for everyone.",
	},
	{
		number: "4",
		icon: Users,
		title: "Receive Bids from Vetted Members",
		description:
			"Only our hand-picked members receive job alerts. View their verified profiles, ratings, and track records to make informed decisions.",
	},
	{
		number: "5",
		icon: Handshake,
		title: "Select & Connect",
		description:
			"Compare bids, message contractors directly, and select the best fit for your project. All communications are tracked in one place.",
	},
	{
		number: "6",
		icon: CheckCircle,
		title: "Complete & Pay Securely",
		description:
			"Track project milestones, manage timelines, and handle payments through the platform. Payment is only released when work is approved.",
	},
	{
		number: "7",
		icon: Star,
		title: "Rate & Review",
		description:
			"After project completion, both parties leave ratings and reviews. This builds reputations and helps everyone make better decisions.",
	},
];

export default function HowItWorks() {
	return (
		<main className="min-h-screen bg-background">
			{/* Hero */}
			<section className="relative overflow-hidden bg-gradient-hero pt-32 pb-20">
				<div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAzKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-50" />
				<div className="container relative z-10 mx-auto px-4">
					<div className="mx-auto max-w-3xl text-center">
						<span className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-4 py-2 font-medium text-primary-foreground dark:text-primary text-sm">
							<HardHat className="h-4 w-4" />
							Vetted & Referred
						</span>
						<h1 className="mb-6 font-extrabold text-4xl text-primary-foreground dark:text-primary md:text-5xl lg:text-6xl">
							How <span className="text-gradient">BuildMatch</span> Works
						</h1>
						<p className="mx-auto max-w-2xl text-lg text-primary-foreground/80 dark:text-primary/80">
							We've been on the tools. We built an exclusive network where the
							best find the best — and everyone else is shown the door.
						</p>
					</div>
				</div>
			</section>

			{/* Steps */}
			<section className="py-24">
				<div className="container mx-auto px-4">
					<div className="mb-16 text-center">
						<h2 className="mb-4 font-bold text-3xl text-foreground md:text-4xl">
							From Job Post to Payment
						</h2>
						<p className="mx-auto max-w-2xl text-lg text-muted-foreground">
							We've stripped out all the faff. Here's how it works, step by
							step.
						</p>
					</div>

					<div className="mx-auto mb-10 max-w-4xl">
						<div className="rounded-2xl border border-border bg-muted/30 p-5 sm:p-6">
							<p className="mb-1 font-semibold text-foreground">
								Running a building company with multiple sites?
							</p>
							<p className="text-muted-foreground">
								Keep each site organised under its own project hub (plans,
								schedules, photos, access notes), delegate Site Managers per
								project, and post multiple jobs faster using the saved site
								details.
							</p>
						</div>
					</div>

					<div className="mx-auto max-w-4xl">
						{steps.map((step, index) => (
							<div
								key={step.number}
								className="relative flex gap-8 pb-16 last:pb-0"
							>
								{index !== steps.length - 1 && (
									<div className="absolute top-14 left-7 h-full w-0.5 bg-border" />
								)}

								<div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-accent">
									<span className="font-bold text-accent-foreground text-lg">
										{step.number}
									</span>
								</div>

								<div className="flex-1 pt-2">
									<div className="mb-3 flex items-center gap-3">
										<step.icon className="h-6 w-6 text-accent" />
										<h3 className="font-bold text-2xl text-foreground">
											{step.title}
										</h3>
									</div>
									<p className="text-lg text-muted-foreground leading-relaxed">
										{step.description}
									</p>
								</div>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* For Subcontractors - Payment Guarantee */}
			<section className="relative overflow-hidden bg-gradient-to-br from-emerald-500/5 via-background to-accent/5 py-16 sm:py-24">
				<div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgwLDAsMCwwLjAzKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-50" />

				<div className="container relative z-10 mx-auto px-4">
					<div className="mx-auto max-w-5xl">
						{/* Header */}
						<div className="mb-10 text-center sm:mb-16">
							<span className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 font-medium text-emerald-600 text-xs sm:px-4 sm:py-2 sm:text-sm dark:text-emerald-400">
								<Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
								For Subcontractors
							</span>
							<h2 className="mb-4 font-bold text-2xl text-foreground sm:text-3xl md:text-4xl lg:text-5xl">
								Get Paid On Time.
								<br />
								<span className="text-emerald-600 dark:text-emerald-400">
									Every Single Time.
								</span>
							</h2>
							<p className="mx-auto max-w-2xl text-base text-muted-foreground sm:text-lg">
								When a builder accepts your quote, we secure the payment
								straight away. Complete the job, get paid instantly. No more
								chasing invoices.
							</p>
						</div>

						{/* Payment Flow Visual - 6 Steps */}
						<div className="mb-8 grid grid-cols-2 gap-3 sm:mb-12 sm:grid-cols-3 sm:gap-4 md:gap-6">
							{[
								{
									step: 1,
									title: "Quote Accepted",
									description: "Builder accepts your $20,000 quote",
								},
								{
									step: 2,
									title: "Payment Secured",
									description:
										"We lock in the payment — no money leaves until work is approved",
								},
								{
									step: 3,
									title: "Job Starts",
									description: "You begin work with payment secured",
								},
								{
									step: 4,
									title: "Milestone Submitted",
									description: "You complete a phase and submit for $5,000",
								},
								{
									step: 5,
									title: "Builder Approves",
									description: "Builder reviews and clicks approve",
								},
								{
									step: 6,
									title: "You Get Paid",
									description: "Only $5,000 is charged — you're paid instantly",
								},
							].map((step, index) => (
								<div key={index} className="relative">
									<div className="h-full rounded-xl border border-border bg-card p-4 text-center transition-colors hover:border-emerald-500/30 sm:rounded-2xl sm:p-6">
										<div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 font-bold text-emerald-600 text-xs sm:mb-3 sm:h-10 sm:w-10 sm:text-sm dark:text-emerald-400">
											{step.step}
										</div>
										<h3 className="mb-1 font-bold text-foreground text-sm sm:text-base">
											{step.title}
										</h3>
										<p className="text-muted-foreground text-xs sm:text-sm">
											{step.description}
										</p>
									</div>
								</div>
							))}
						</div>

						{/* Key Message */}
						<div className="mb-6 rounded-xl border border-emerald-500/20 bg-card p-5 sm:mb-8 sm:rounded-2xl sm:p-8 md:p-10">
							<div className="mb-5 flex flex-col items-start gap-3 sm:mb-6 sm:flex-row sm:gap-4">
								<div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500/10 sm:h-12 sm:w-12">
									<Shield className="h-5 w-5 text-emerald-600 sm:h-6 sm:w-6 dark:text-emerald-400" />
								</div>
								<div>
									<h3 className="mb-2 font-bold text-foreground text-lg sm:text-xl">
										How We Protect Your Payment
									</h3>
									<p className="text-muted-foreground text-sm sm:text-base">
										When a builder accepts your quote, we{" "}
										<span className="font-medium text-foreground">
											secure the full amount
										</span>{" "}
										— it's locked in and ready to go. The builder isn't charged
										until you complete the work and they approve it.{" "}
										<span className="font-medium text-foreground">
											Simple as that.
										</span>
									</p>
								</div>
							</div>
							<div className="grid gap-4 border-border border-t pt-5 sm:grid-cols-2 sm:gap-6 sm:pt-6">
								<div className="flex items-start gap-3">
									<CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-500" />
									<div>
										<div className="font-medium text-foreground text-sm sm:text-base">
											No upfront charge for builders
										</div>
										<p className="text-muted-foreground text-xs sm:text-sm">
											Money is only captured when milestones are approved
										</p>
									</div>
								</div>
								<div className="flex items-start gap-3">
									<CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-500" />
									<div>
										<div className="font-medium text-foreground text-sm sm:text-base">
											Instant payout for subbies
										</div>
										<p className="text-muted-foreground text-xs sm:text-sm">
											Get paid immediately when work is approved
										</p>
									</div>
								</div>
							</div>
						</div>

						{/* Key Benefits */}
						<div className="rounded-xl border border-border bg-card p-5 sm:rounded-2xl sm:p-8 md:p-10">
							<div className="grid grid-cols-3 gap-4 sm:gap-8">
								<div className="text-center">
									<div className="mb-1 font-bold text-emerald-600 text-xl sm:mb-2 sm:text-2xl md:text-3xl dark:text-emerald-400">
										$0
									</div>
									<div className="font-medium text-foreground text-xs sm:text-sm md:text-base">
										Charged Upfront
									</div>
									<p className="mt-1 hidden text-muted-foreground text-xs sm:block">
										Payment secured — no money moves yet
									</p>
								</div>
								<div className="text-center">
									<div className="mb-1 font-bold text-emerald-600 text-xl sm:mb-2 sm:text-2xl md:text-3xl dark:text-emerald-400">
										Milestone
									</div>
									<div className="font-medium text-foreground text-xs sm:text-sm md:text-base">
										Based
									</div>
									<p className="mt-1 hidden text-muted-foreground text-xs sm:block">
										Break big jobs into manageable chunks
									</p>
								</div>
								<div className="text-center">
									<div className="mb-1 font-bold text-emerald-600 text-xl sm:mb-2 sm:text-2xl md:text-3xl dark:text-emerald-400">
										Instant
									</div>
									<div className="font-medium text-foreground text-xs sm:text-sm md:text-base">
										Payout
									</div>
									<p className="mt-1 hidden text-muted-foreground text-xs sm:block">
										No waiting 30, 60, or 90 days
									</p>
								</div>
							</div>
						</div>

						{/* CTA */}
						<div className="mt-8 text-center sm:mt-10">
							<Button variant="accent" size="lg" asChild>
								<Link href="/signup/subcontractor">
									Apply for Membership
									<ArrowRight className="h-5 w-5" />
								</Link>
							</Button>
						</div>
					</div>
				</div>
			</section>

			{/* Founder Callout */}
			<section className="border-border border-y py-16">
				<div className="container mx-auto px-4">
					<div className="flex flex-col items-center justify-center gap-6 text-center md:flex-row md:text-left">
						<div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-primary">
							<HardHat className="h-8 w-8 text-white" />
						</div>
						<div>
							<p className="font-semibold text-foreground text-lg">
								"Founded by a chippie with 12 years on the tools."
							</p>
							<p className="text-muted-foreground">
								We know the pain points because we've lived them — on both sides
								of the job.
							</p>
						</div>
					</div>
				</div>
			</section>

			{/* CTA */}
			<section className="bg-muted/50 py-20">
				<div className="container mx-auto px-4 text-center">
					<h2 className="mb-6 font-bold text-3xl text-foreground md:text-4xl">
						Ready to Apply?
					</h2>
					<p className="mx-auto mb-8 max-w-xl text-lg text-muted-foreground">
						Join Australia's most exclusive network of elite construction
						professionals. Vetted & referred.
					</p>
					<div className="flex flex-col justify-center gap-4 sm:flex-row">
						<Button variant="accent" size="lg" asChild>
							<Link href="/signup/builder">
								Apply as Builder
								<ArrowRight className="h-5 w-5" />
							</Link>
						</Button>
						<Button variant="outline" size="lg" asChild>
							<Link href="/signup/subcontractor">Apply as Subcontractor</Link>
						</Button>
					</div>
				</div>
			</section>
		</main>
	);
}

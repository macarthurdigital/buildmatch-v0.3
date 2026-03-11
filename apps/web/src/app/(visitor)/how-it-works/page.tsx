"use client";
import { ArrowRight, CheckCircle, HardHat, Shield, Star } from "lucide-react";
import Link from "next/link";
import { KeyFeaturesDemo } from "@/components/how-it-works/KeyFeaturesDemo";
import { Button } from "@/components/ui/button";

export default function HowItWorks() {
	return (
		<main className="min-h-screen bg-background">
			{/* Hero */}
			<section className="relative overflow-hidden bg-gradient-hero pt-32 pb-20">
				<div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAzKSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-50" />
				<div className="container relative z-10 mx-auto px-4">
					<div className="mx-auto max-w-3xl text-center">
						<span className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-4 py-2 font-medium text-primary-foreground text-sm dark:text-primary">
							<HardHat className="h-4 w-4" />
							Vetted & Referred
						</span>
						<h1 className="mb-6 font-extrabold text-4xl text-primary-foreground md:text-5xl lg:text-6xl dark:text-primary">
							How <span className="text-gradient">BuildMatch</span> Works
						</h1>
						<p className="mx-auto max-w-2xl text-lg text-primary-foreground/80 dark:text-primary">
							We've been on the tools. We built an exclusive network where the
							best find the best — and everyone else is shown the door.
						</p>
					</div>
				</div>
			</section>

			{/* Key Features Demo */}
			<KeyFeaturesDemo />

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
								When a builder accepts your quote, you work to agreed terms.
								Complete the work, get it approved, and get paid — the builder
								pays when they approve. No more chasing invoices.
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
									title: "Payment on Approval",
									description:
										"Builder pays when they approve each milestone — no charge until then",
								},
								{
									step: 3,
									title: "Job Starts",
									description: "You begin work to agreed milestones",
								},
								{
									step: 4,
									title: "Milestone Submitted",
									description: "You complete a phase and submit for approval",
								},
								{
									step: 5,
									title: "Builder Approves",
									description: "Builder reviews and clicks approve",
								},
								{
									step: 6,
									title: "You Get Paid",
									description:
										"Builder pays that milestone andyou're paid as soon as they approve",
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
										How Payments Work
									</h3>
									<p className="text-muted-foreground text-sm sm:text-base">
										Work to agreed terms — whether by milestones or timesheets.
										When you complete the work and the builder approves it,
										you're paid. Builders are rated on how fast they approve and
										pay — so you know who pays on time.
									</p>
								</div>
							</div>
							<div className="grid gap-4 border-border border-t pt-5 sm:grid-cols-2 sm:gap-6 sm:pt-6">
								<div className="flex items-start gap-3">
									<CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-500" />
									<div>
										<div className="font-medium text-foreground text-sm sm:text-base">
											No charge until approval
										</div>
										<p className="text-muted-foreground text-xs sm:text-sm">
											Builder is only charged when they approves the work
										</p>
									</div>
								</div>
								<div className="flex items-start gap-3">
									<CheckCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-500" />
									<div>
										<div className="font-medium text-foreground text-sm sm:text-base">
											Paid when approved
										</div>
										<p className="text-muted-foreground text-xs sm:text-sm">
											Get paid as soon as the builder approves the work
										</p>
									</div>
								</div>
							</div>
						</div>

						{/* Builder Accountability */}
						<div className="mb-6 rounded-xl border border-border bg-card p-5 sm:mb-8 sm:rounded-2xl sm:p-8 md:p-10">
							<div className="mb-5 flex flex-col items-start gap-3 sm:mb-6 sm:flex-row sm:gap-4">
								<div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-amber-500/10 sm:h-12 sm:w-12">
									<Star className="h-5 w-5 text-amber-600 sm:h-6 sm:w-6 dark:text-amber-400" />
								</div>
								<div>
									<h3 className="mb-2 font-bold text-foreground text-lg sm:text-xl">
										Builders Are Rated on Payment Speed
									</h3>
									<p className="text-muted-foreground text-sm sm:text-base">
										Every builder has an automated{" "}
										<span className="font-medium text-foreground">
											"Pays on Time"
										</span>{" "}
										rating — calculated from how fast they approve your
										completed work. No hiding behind excuses. The data speaks
										for itself.
									</p>
								</div>
							</div>
							<div className="grid grid-cols-2 gap-3 border-border border-t pt-5 sm:grid-cols-4 sm:gap-4 sm:pt-6">
								<div className="rounded-xl border border-emerald-500/15 bg-emerald-500/5 p-4 text-center">
									<div className="mb-1 font-bold text-base text-emerald-600 sm:text-lg dark:text-emerald-400">
										Within 7 days
									</div>
									<div className="mb-1 flex items-center justify-center gap-0.5">
										{[1, 2, 3, 4, 5].map((i) => (
											<Star
												key={i}
												className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
											/>
										))}
									</div>
									<p className="text-muted-foreground text-xs">
										Full rating maintained
									</p>
								</div>
								<div className="rounded-xl border border-amber-500/15 bg-amber-500/5 p-4 text-center">
									<div className="mb-1 font-bold text-amber-600 text-base sm:text-lg dark:text-amber-400">
										7–14 days
									</div>
									<div className="mb-1 flex items-center justify-center gap-0.5">
										{[1, 2, 3, 4].map((i) => (
											<Star
												key={i}
												className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
											/>
										))}
										<Star className="h-3.5 w-3.5 text-muted-foreground/30" />
									</div>
									<p className="text-muted-foreground text-xs">
										Blocked from posting tenders
									</p>
								</div>
								<div className="rounded-xl border border-orange-500/15 bg-orange-500/5 p-4 text-center">
									<div className="mb-1 font-bold text-base text-orange-600 sm:text-lg dark:text-orange-400">
										14–30 days
									</div>
									<div className="mb-1 flex items-center justify-center gap-0.5">
										{[1, 2, 3].map((i) => (
											<Star
												key={i}
												className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
											/>
										))}
										{[4, 5].map((i) => (
											<Star
												key={i}
												className="h-3.5 w-3.5 text-muted-foreground/30"
											/>
										))}
									</div>
									<p className="text-muted-foreground text-xs">
										Rating drops significantly
									</p>
								</div>
								<div className="rounded-xl border border-destructive/15 bg-destructive/5 p-4 text-center">
									<div className="mb-1 font-bold text-base text-destructive sm:text-lg">
										30+ days
									</div>
									<div className="mb-1 flex items-center justify-center gap-0.5">
										{[1, 2].map((i) => (
											<Star
												key={i}
												className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
											/>
										))}
										{[3, 4, 5].map((i) => (
											<Star
												key={i}
												className="h-3.5 w-3.5 text-muted-foreground/30"
											/>
										))}
									</div>
									<p className="text-muted-foreground text-xs">
										Strike recorded + blocked
									</p>
								</div>
							</div>
							<p className="mt-3 text-center text-muted-foreground text-xs">
								Avg 4★+ earns the{" "}
								<span className="font-medium text-foreground">
									"Pays on Time"
								</span>{" "}
								badge on your profile
							</p>
							<p className="mt-4 text-center text-muted-foreground text-xs sm:mt-5 sm:text-sm">
								Builders with repeated late payments are{" "}
								<span className="font-medium text-foreground">
									blocked from posting new jobs
								</span>{" "}
								and eventually{" "}
								<span className="font-medium text-foreground">
									removed from the platform
								</span>
								. You'll always know who pays on time before you quote.
							</p>
						</div>

						{/* Key Benefits */}
						{/* <div className="bg-card border border-border rounded-xl sm:rounded-2xl p-5 sm:p-8 md:p-10">
              <div className="grid grid-cols-3 gap-4 sm:gap-8">
                <div className="text-center">
                  <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mb-1 sm:mb-2">$0</div>
                  <div className="text-foreground font-medium text-xs sm:text-sm md:text-base">Charged Upfront</div>
                  <p className="text-xs text-muted-foreground mt-1 hidden sm:block">Builder pays when they approve each milestone</p>
                </div>
                <div className="text-center">
                  <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mb-1 sm:mb-2">Milestone</div>
                  <div className="text-foreground font-medium text-xs sm:text-sm md:text-base">Based</div>
                  <p className="text-xs text-muted-foreground mt-1 hidden sm:block">Break big jobs into manageable chunks</p>
                </div>
                <div className="text-center">
                  <div className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mb-1 sm:mb-2">On</div>
                  <div className="text-foreground font-medium text-xs sm:text-sm md:text-base">Approval</div>
                  <p className="text-xs text-muted-foreground mt-1 hidden sm:block">No waiting 30, 60, or 90 days</p>
                </div>
              </div>
            </div> */}

						{/* CTA */}
						<div className="mt-8 text-center sm:mt-10">
							<Button variant="hero" size="lg" asChild>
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
						<Button variant="hero" size="lg" asChild>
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

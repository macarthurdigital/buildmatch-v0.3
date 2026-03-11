import { Hammer, Shield, Target, Users } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const values = [
	{
		icon: Hammer,
		title: "Built by Tradies",
		description:
			"We understand the industry because we've lived it. 12 years on the tools taught us what builders and subbies really need.",
	},
	{
		icon: Users,
		title: "Vetted & Referred Network",
		description:
			"We're exclusive by design. Only the top builders and subcontractors make the cut—vetted by industry professionals and referred by trusted members.",
	},
	{
		icon: Shield,
		title: "Trust & Transparency",
		description:
			"Verified credentials, honest reviews, and clear communication. Every subbie on the platform has earned their place.",
	},
	{
		icon: Target,
		title: "Clear Payment Terms",
		description:
			"Get paid on time, every time. Work to agreed milestones — when the builder approves each one, you get paid. No more chasing invoices.",
	},
];

export default function About() {
	return (
		<div className="min-h-screen bg-background">
			<main>
				{/* Hero Section */}
				<section className="bg-gradient-hero py-20 text-primary-foreground lg:py-32 dark:text-primary">
					<div className="container mx-auto px-4">
						<div className="mx-auto max-w-3xl text-center">
							<h1 className="mb-6 font-bold text-4xl lg:text-5xl">
								Australia's Most Exclusive
								<span className="text-accent"> Trade Network</span>
							</h1>
							<p className="text-lg text-primary-foreground/80 leading-relaxed dark:text-primary">
								BuildMatch is more than a directory—it's a curated network of
								the best builders and subcontractors in the country, backed by a
								platform that handles project management, payments, scheduling,
								and everything in between. Vetted members, reliable payments,
								and one standard: quality.
							</p>
						</div>
					</div>
				</section>

				{/* Story Section */}
				<section className="py-20">
					<div className="container mx-auto px-4">
						<div className="mx-auto max-w-4xl">
							<div className="grid items-center gap-12 md:grid-cols-2">
								<div>
									<h2 className="mb-6 font-bold text-3xl text-foreground">
										Two Founders, One Mission
									</h2>
									<div className="space-y-4 text-muted-foreground">
										<p>
											Founded by two mates from different worlds—one of us with
											over a decade of experience on the tools and running
											high-end residential projects, the other from a
											tech/consulting background. We saw an industry that had
											been somewhat left behind in terms of efficiency and
											innovation.
										</p>
										<p>
											Having highlighted some of the issues within the
											construction industry, and having seen how the right tools
											can streamline operations, cut waste, and create real
											efficiencies across other industries, an idea became a
											company with a singular goal—helping builders and
											subcontractors get the long overdue transformation the
											construction industry needed.
										</p>
										<p>
											Together, we built BuildMatch: a curated network of the
											best tradies and builders, powered by a platform that
											handles project management, milestone tracking, invoicing,
											scheduling, and milestone payments—so you can focus on the
											work, not the admin.
										</p>
										<p>
											This is not your everyday platform open to all. Our
											builders and subcontractors are carefully selected and
											recognised as leaders of industry. To enquire about
											joining the family, follow the link below to get
											BuildMatch Certified.
										</p>
									</div>
								</div>
								<div className="rounded-2xl bg-primary p-8">
									<div className="text-center">
										<div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-accent/20">
											<Hammer className="h-12 w-12 text-accent" />
										</div>
										<p className="mb-2 font-semibold text-primary-foreground text-xl">
											"The best trades deserve the best platform."
										</p>
										<p className="text-primary-foreground/70 text-sm">
											— The idea behind BuildMatch
										</p>
									</div>
								</div>
							</div>
						</div>
					</div>
				</section>

				{/* Values Section */}
				<section className="bg-primary py-20">
					<div className="container mx-auto px-4">
						<div className="mx-auto max-w-4xl">
							<h2 className="mb-12 text-center font-bold text-3xl text-primary-foreground">
								What We Stand For
							</h2>
							<div className="grid gap-8 sm:grid-cols-2">
								{values.map((value) => (
									<div
										key={value.title}
										className="rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 p-6 backdrop-blur-sm"
									>
										<div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-accent/20">
											<value.icon className="h-6 w-6 text-accent" />
										</div>
										<h3 className="mb-2 font-semibold text-primary-foreground text-xl">
											{value.title}
										</h3>
										<p className="text-primary-foreground/70">
											{value.description}
										</p>
									</div>
								))}
							</div>
						</div>
					</div>
				</section>

				{/* Mission Section */}
				<section className="py-20">
					<div className="container mx-auto px-4">
						<div className="mx-auto max-w-3xl text-center">
							<h2 className="mb-6 font-bold text-3xl text-foreground">
								Our Mission
							</h2>
							<p className="mb-8 text-lg text-muted-foreground">
								To build a network of the best of the best—vetted builders and
								subcontractors who hold each other to the highest standard—and
								give them a platform that manages everything from quoting and
								scheduling to milestone payments and project reporting. One
								network, one platform, zero excuses.
							</p>
							<div className="flex flex-col justify-center gap-4 sm:flex-row">
								<Button asChild size="lg">
									<Link href="/get-started">Join BuildMatch</Link>
								</Button>
								<Button asChild variant="outline" size="lg">
									<Link href="/contact">Get in Touch</Link>
								</Button>
							</div>
						</div>
					</div>
				</section>
			</main>
		</div>
	);
}

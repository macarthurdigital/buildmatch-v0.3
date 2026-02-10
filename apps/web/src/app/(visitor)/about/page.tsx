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
		title: "Secure Payments",
		description:
			"Get paid on time, every time. Payments are held securely when quotes are accepted—no more chasing invoices.",
	},
];

export default function About() {
	return (
		<div className="min-h-screen bg-background">
			<main>
				{/* Hero Section */}
				<section className="bg-gradient-hero py-20 text-primary-foreground dark:text-primary lg:py-32">
					<div className="container mx-auto px-4">
						<div className="mx-auto max-w-3xl text-center">
							<h1 className="mb-6 font-bold text-4xl lg:text-5xl">
								Australia's Most Exclusive
								<span className="text-accent"> Trade Network</span>
							</h1>
							<p className="text-lg text-primary-foreground/80 dark:text-primary/80 leading-relaxed">
								BuildMatch connects the best builders with the top
								subcontractors in the country—vetted & referred. We're not for
								everyone. We're for the best. Both sides are vetted, secure
								payments, and a network where quality is the only standard.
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
										From the Tools to Tech
									</h2>
									<div className="space-y-4 text-muted-foreground">
										<p>
											After more than a decade as a chippy, I'd had enough of
											the chaos. Great subbies were impossible to find—and when
											you did find them, getting paid on time was another battle
											entirely. The industry was full of cowboys and unreliable
											operators.
										</p>
										<p>
											I knew there had to be a better way. BuildMatch is that
											way—a platform where only the top builders and
											subcontractors make the cut, vetted by industry
											professionals and referred by trusted members. We verify
											every applicant's credentials and ensure payments are
											secure before work begins.
										</p>
										<p>
											This isn't a marketplace for everyone. It's a curated
											network for the best tradies and the builders who want to
											work with them.
										</p>
									</div>
								</div>
								<div className="rounded-2xl bg-primary p-8">
									<div className="text-center">
										<div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-accent/20">
											<Hammer className="h-12 w-12 text-accent" />
										</div>
										<p className="mb-2 font-semibold text-primary-foreground dark:text-primary text-xl">
											"Finding the right trades shouldn't be this hard."
										</p>
										<p className="text-primary-foreground/70 dark:text-primary/70 text-sm">
											— The thought that started it all
										</p>
									</div>
								</div>
							</div>
						</div>
					</div>
				</section>

				{/* Values Section */}
				<section className="bg-gradient-hero py-20">
					<div className="container mx-auto px-4">
						<div className="mx-auto max-w-4xl">
							<h2 className="mb-12 text-center font-bold text-3xl text-primary-foreground dark:text-primary">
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
<h3 className="mb-2 font-semibold text-primary-foreground dark:text-primary text-xl">
										{value.title}
										</h3>
										<p className="text-primary-foreground/70 dark:text-primary/70">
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
								To build Australia's most trusted network of elite builders and
								subcontractors—vetted by industry professionals, referred by top
								members, and backed by secure payments. We're raising the
								standard for residential construction, one verified member at a
								time.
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

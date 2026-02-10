import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function Hero() {
	return (
		<section className="relative flex min-h-screen items-center overflow-hidden bg-gradient-hero">
			{/* Subtle grid pattern */}
			<div
				className="absolute inset-0 opacity-[0.03]"
				style={{
					backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
				}}
			/>

			<div className="container relative z-10 mx-auto px-4 pt-20">
				<div className="max-w-4xl">
					{/* Badge */}
					<div className="mb-8 flex animate-fade-up flex-wrap items-center gap-3">
						<span className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-4 py-2 font-medium dark:text-primary text-primary-foreground text-sm">
							Australia's Most Exclusive Trade Network
						</span>
						<span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/20 px-3 py-1.5 font-semibold text-accent text-xs uppercase tracking-wide">
							Vetted & Referred
						</span>
					</div>

					{/* Headline */}
					<h1 className="mb-6 animate-fade-up-delay-1 font-extrabold text-4xl text-primary-foreground dark:text-primary leading-[1.1] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
						Finding the right trades
						<br />
						<span className="text-primary-foreground/60 dark:text-primary/60">
							shouldn't be this hard.
						</span>
					</h1>

					{/* Subheadline */}
					<p className="mb-10 max-w-2xl animate-fade-up-delay-2 text-lg text-primary-foreground/70 dark:text-primary/70 leading-relaxed md:text-xl">
						Founded by a chippie with over a decade on the tools, we've built an
						exclusive inner circle of Australia's elite builders and trades.
						Both sides are vetted. You can't just sign up — you have to earn
						your place. Vetted. Referred. Trusted. This is where the best find
						the best.
					</p>

					<p className="mb-10 animate-fade-up-delay-2 font-semibold text-primary-foreground dark:text-primary text-xl md:text-2xl">
						Apply to join. Prove your worth. Build with the best.
					</p>

					{/* CTAs */}
					<div className="mb-16 flex animate-fade-up-delay-3 flex-col gap-4 sm:flex-row">
						<Button variant="hero" size="lg" asChild>
							<Link href="/signup/builder">
								I'm a Builder
								<ArrowRight className="h-5 w-5" />
							</Link>
						</Button>
						<Button variant="secondary" className="" size="lg" asChild>
							<Link href="/signup/subcontractor">I'm a Subcontractor</Link>
						</Button>
					</div>

					{/* Brand tagline */}
					<div className="mb-8 animate-fade-up-delay-3">
						<p className="font-bold text-3xl text-primary-foreground dark:text-primary tracking-tight sm:text-4xl">
							BuildMatch
						</p>
						<p className="font-semibold text-2xl text-accent sm:text-3xl">
							BuildBetter
						</p>
					</div>

					{/* Trust indicators */}
					<div className="flex animate-fade-up-delay-3 flex-wrap items-center gap-4 text-primary-foreground/50 dark:text-primary/50 text-sm md:gap-8">
						<span>Vetted & referred</span>
						<span className="hidden h-1 w-1 rounded-full bg-primary-foreground/30 sm:block" />
						<span>Vetted members</span>
						<span className="hidden h-1 w-1 rounded-full bg-primary-foreground/30 sm:block" />
						<span>Earn your place</span>
					</div>
				</div>
			</div>
		</section>
	);
}

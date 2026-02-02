import { ArrowRight, Check } from "lucide-react";

const benefits = [
	{
		audience: "Builders",
		benefit:
			"gain exclusive access to a hand-picked network of elite trades — vetted, referred, and trusted.",
	},
	{
		audience: "Elite tradies",
		benefit:
			"join an inner circle that values your craft and connects you with builders who demand excellence.",
	},
	{
		audience: "Merit matters",
		benefit:
			"top performers rise to the top. Underperformers are shown the door. We protect the network.",
	},
	{
		audience: "Built by tradies",
		benefit:
			"we understand the industry because we've lived it. This is our network too — and we're selective about who joins.",
	},
];

export function Testimonials() {
	return (
		<section className="bg-muted/30 py-16 sm:py-24">
			<div className="container mx-auto px-4">
				<div className="mx-auto max-w-4xl">
					<div className="mb-10 text-center sm:mb-16">
						<span className="mb-4 inline-block rounded-full bg-foreground px-3 py-1 font-semibold text-background text-xs uppercase tracking-wider sm:mb-6">
							Exclusive Membership
						</span>
						<h2 className="mb-4 font-bold text-2xl text-foreground sm:mb-6 sm:text-3xl md:text-4xl lg:text-5xl">
							Why the Best Builders & Trades
							<br />
							<span className="text-muted-foreground">Apply to Join</span>
						</h2>
					</div>

					<div className="space-y-3 sm:space-y-4">
						{benefits.map((item, index) => (
							<div
								key={index}
								className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-all duration-300 hover:border-foreground/20 sm:gap-4 sm:rounded-2xl sm:p-6"
							>
								<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground sm:h-10 sm:w-10">
									<Check className="h-4 w-4 text-background sm:h-5 sm:w-5" />
								</div>
								<p className="pt-1 text-foreground text-sm sm:pt-1.5 sm:text-base md:text-lg">
									<span className="font-semibold">{item.audience}:</span>{" "}
									<span className="text-muted-foreground">{item.benefit}</span>
								</p>
							</div>
						))}
					</div>

					{/* Vision */}
					<div className="mt-10 rounded-2xl bg-foreground p-6 text-center text-background sm:mt-16 sm:rounded-3xl sm:p-8 md:p-10">
						<h3 className="mb-3 font-bold text-xl sm:mb-4 sm:text-2xl md:text-3xl">
							An Exclusive Inner Circle, Not a Marketplace
						</h3>
						<p className="mx-auto mb-5 max-w-2xl text-sm opacity-80 sm:mb-6 sm:text-base md:text-lg">
							Other platforms let anyone in. We don't. BuildMatch is an
							invitation-only network of Australia's elite builders and trades.
							Both builders and subcontractors are vetted, referred, and
							approved. This is where the best connect with the best.
						</p>
						<div className="flex flex-col items-center justify-center gap-2 text-xs sm:flex-row sm:gap-4 sm:text-sm">
							<span className="rounded-full bg-background/10 px-3 py-1.5 sm:px-4 sm:py-2">
								By invitation only
							</span>
							<ArrowRight className="hidden h-4 w-4 opacity-50 sm:block" />
							<span className="rounded-full bg-background/10 px-3 py-1.5 sm:px-4 sm:py-2">
								Vetted members
							</span>
							<ArrowRight className="hidden h-4 w-4 opacity-50 sm:block" />
							<span className="rounded-full bg-background/10 px-3 py-1.5 sm:px-4 sm:py-2">
								Earn your place
							</span>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}

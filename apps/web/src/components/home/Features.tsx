import { Banknote, CreditCard, MapPin, Shield, Star } from "lucide-react";

const approaches = [
	{
		icon: CreditCard,
		title: "Payments Secured Upfront",
		description:
			"When a quote is accepted, we secure the payment straight away. The builder isn't charged until the work is done and approved.",
		highlight: true,
	},
	{
		icon: MapPin,
		title: "Site Visits Before Bidding",
		description:
			"Members can request to visit the job site before quoting. Better estimates mean fewer surprises for everyone.",
	},
	{
		icon: Star,
		title: "Reviews Determine Standing",
		description:
			"Every job builds your track record within the network. Top performers rise. Underperformers are removed.",
	},
	{
		icon: Shield,
		title: "Vetted & Referred",
		description:
			"This isn't an open marketplace. Both builders and subcontractors are vetted and referred. You have to earn your place.",
	},
];

export function Features() {
	return (
		<section className="bg-background py-24">
			<div className="container mx-auto px-4">
				<div className="mx-auto mb-16 max-w-3xl text-center">
					<span className="mb-6 inline-block rounded-full bg-foreground px-3 py-1 font-semibold text-background text-xs uppercase tracking-wider">
						Why BuildMatch
					</span>
					<h2 className="mb-6 font-bold text-3xl text-foreground md:text-4xl lg:text-5xl">
						An exclusive inner circle.
						<br />
						<span className="text-muted-foreground">
							Where the best connect with the best.
						</span>
					</h2>
				</div>

				<div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-2 lg:grid-cols-4">
					{approaches.map((approach, index) => (
						<div
							key={approach.title}
							className={`group rounded-2xl border p-8 transition-all duration-300 hover:shadow-soft ${
								approach.highlight
									? "border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-accent/10 hover:border-emerald-500/50"
									: "border-border hover:border-foreground/20"
							}`}
						>
							<div
								className={`mb-6 flex h-12 w-12 items-center justify-center rounded-full ${
									approach.highlight ? "bg-emerald-500" : "bg-foreground"
								}`}
							>
								<approach.icon className="h-6 w-6 text-background" />
							</div>
							<h3
								className={`mb-3 font-bold text-xl ${approach.highlight ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}
							>
								{approach.title}
							</h3>
							<p className="text-muted-foreground leading-relaxed">
								{approach.description}
							</p>
						</div>
					))}
				</div>
			</div>
		</section>
	);
}

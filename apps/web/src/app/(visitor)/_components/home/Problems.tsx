import {
	Briefcase,
	Clock,
	FileText,
	HardHat,
	MessageSquare,
	Receipt,
	Shield,
	TrendingUp,
	Users,
} from "lucide-react";

const forBuilders = [
	{
		icon: FileText,
		text: "Post jobs instantly: scope, location, dates, and budget.",
	},
	{
		icon: HardHat,
		text: "Get multiple quotes from our community of quality trades — fast.",
	},
	{
		icon: Clock,
		text: "Compare by price, rating, past work, and response speed.",
	},
	{
		icon: Briefcase,
		text: "Build your own preferred contractor list automatically.",
	},
	{
		icon: MessageSquare,
		text: "Manage chat, scheduling, and payments in one secure place.",
	},
	{
		icon: Users,
		text: "Exclusive access to a hand-picked network — vetted, referred, and trusted.",
	},
];

const forSubbies = [
	{
		icon: Receipt,
		text: "Get paid on time, every time — payments are secured the moment your quote is accepted.",
	},
	{
		icon: Briefcase,
		text: "Join an exclusive inner circle — only the best builders, the best work, the best tradies.",
	},
	{
		icon: HardHat,
		text: "Build a reputation that opens doors across our vetted network.",
	},
	{
		icon: TrendingUp,
		text: "Top performers rise to the top. Underperformers are shown the door. We protect the network.",
	},
	{
		icon: Shield,
		text: "Built by tradies who've lived it — this is our network too, and we're selective about who joins.",
	},
];

export function Problems() {
	return (
		<section className="bg-background py-16 sm:py-24">
			<div className="container mx-auto px-4">
				<div className="grid gap-8 sm:gap-12 lg:grid-cols-2 lg:gap-16">
					{/* For Builders */}
					<div className="rounded-2xl border border-border bg-muted/50 p-6 sm:rounded-3xl sm:p-8 lg:p-10">
						<div className="mb-4 flex flex-wrap items-center gap-2 sm:mb-6 sm:gap-3">
							<span className="inline-block rounded-full bg-foreground px-3 py-1 font-semibold text-background text-xs uppercase tracking-wider">
								For Builders
							</span>
							<span className="inline-block rounded-full bg-accent px-3 py-1 font-semibold text-accent-foreground text-xs uppercase tracking-wider">
								Vetted & Referred
							</span>
						</div>
						<h2 className="mb-6 font-bold text-foreground text-xl sm:mb-8 sm:text-2xl md:text-3xl">
							No more chasing. No more uncertainty.
							<br />
							<span className="font-normal text-muted-foreground">
								Just reliable trades, on demand.
							</span>
						</h2>

						<ul className="space-y-3 sm:space-y-4">
							{forBuilders.map((item, index) => (
								<li key={index} className="flex items-start gap-3 sm:gap-4">
									<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-foreground/5 sm:h-10 sm:w-10">
										<item.icon className="h-4 w-4 text-foreground sm:h-5 sm:w-5" />
									</div>
									<span className="pt-1.5 text-foreground/80 text-sm leading-relaxed sm:pt-2 sm:text-base">
										{item.text}
									</span>
								</li>
							))}
						</ul>
					</div>

					{/* For Subcontractors */}
					<div className="rounded-2xl bg-foreground p-6 text-background sm:rounded-3xl sm:p-8 lg:p-10">
						<div className="mb-4 flex flex-wrap items-center gap-2 sm:mb-6 sm:gap-3">
							<span className="inline-block rounded-full bg-background px-3 py-1 font-semibold text-foreground text-xs uppercase tracking-wider">
								For Subcontractors
							</span>
							<span className="inline-block rounded-full bg-accent px-3 py-1 font-semibold text-accent-foreground text-xs uppercase tracking-wider">
								Vetted & Referred
							</span>
						</div>
						<h2 className="mb-6 font-bold text-xl sm:mb-8 sm:text-2xl md:text-3xl">
							Apply to join the inner circle.
							<br />
							<span className="font-normal opacity-60">
								Where elite tradies belong.
							</span>
						</h2>

						<ul className="space-y-3 sm:space-y-4">
							{forSubbies.map((item, index) => (
								<li key={index} className="flex items-start gap-3 sm:gap-4">
									<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background/10 sm:h-10 sm:w-10">
										<item.icon className="h-4 w-4 text-background sm:h-5 sm:w-5" />
									</div>
									<span className="pt-1.5 text-sm leading-relaxed opacity-80 sm:pt-2 sm:text-base">
										{item.text}
									</span>
								</li>
							))}
						</ul>
					</div>
				</div>
			</div>
		</section>
	);
}
